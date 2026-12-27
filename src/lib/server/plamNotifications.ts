import { createVerify, X509Certificate } from 'node:crypto';
import type { NotificationPrefs } from '@/types';
import { getAgendaNow } from '@/lib/agendaTime';
import { formatDateKey } from '@/lib/adminFormat';
import {
  getDocument,
  getFirebaseProjectId,
  getGoogleAccessToken,
  listCollection,
  patchDocument,
  queryCollection,
} from './firebaseRest';

const ADMIN_URL = '/plam-admin';
const OPERATIONAL_ROLES = ['rescatista', 'admin', 'superadmin'];

const NOTIFICATION_DEFAULTS: NotificationPrefs = {
  recordatorio: true,
  liberado: true,
  web: true,
  urg: true,
  caso: true,
  colab: true,
  chat: false,
  adop: false,
  lev: false,
  ev: false,
  seguimientos: true,
};

interface TeamMember {
  email: string;
  name: string;
  role: string;
  financeAccess: boolean;
  tokens: string[];
  prefs: NotificationPrefs;
}

export interface PlamNotification {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  actions?: Array<{ action: string; title: string }>;
  acts?: Record<string, string>;
  ttl?: number;
}

interface FcmErrorPayload {
  error?: {
    status?: string;
    message?: string;
    details?: Array<{ errorCode?: string }>;
  };
}

interface IdentityTokenHeader {
  alg?: string;
  kid?: string;
}

interface IdentityTokenPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  email?: string;
}

interface GoogleCertificateCache {
  certificates: Record<string, string>;
  expiresAt: number;
}

const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certificateCache: GoogleCertificateCache = {
  certificates: {},
  expiresAt: 0,
};

export interface ScheduledRunResult {
  remindersSent: number;
  followUpsSent: number;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parsePreferences(rawPrefs: unknown): NotificationPrefs {
  const source =
    rawPrefs && typeof rawPrefs === 'object' ? (rawPrefs as Record<string, unknown>) : {};
  const readBoolean = (key: keyof NotificationPrefs, legacyKey?: string): boolean => {
    if (key in source) return Boolean(source[key]);
    if (legacyKey && legacyKey in source) return Boolean(source[legacyKey]);
    return NOTIFICATION_DEFAULTS[key];
  };
  return {
    recordatorio: readBoolean('recordatorio'),
    liberado: readBoolean('liberado'),
    web: readBoolean('web'),
    urg: readBoolean('urg', 'urgentes'),
    caso: readBoolean('caso'),
    colab: readBoolean('colab'),
    chat: readBoolean('chat', 'avisos'),
    adop: readBoolean('adop'),
    lev: readBoolean('lev'),
    ev: readBoolean('ev'),
    seguimientos: readBoolean('seguimientos'),
  };
}

/**
 * Loads authorized operational members with their push tokens and preferences.
 */
async function loadOperationalMembers(): Promise<TeamMember[]> {
  const [memberRecords, settingRecords] = await Promise.all([
    listCollection('authorizedEmails'),
    listCollection('notificationSettings'),
  ]);

  const settingsByEmail = new Map<string, Record<string, unknown>>();
  settingRecords.forEach((record) => {
    settingsByEmail.set(record.id.toLowerCase(), record.data);
  });

  return memberRecords
    .map((record) => {
      const data = record.data;
      const email = asString(data.email, record.id).toLowerCase();
      const settings = settingsByEmail.get(email) || {};
      const rawTokens = Array.isArray(settings.tokens) ? settings.tokens : [];
      const tokens = rawTokens.filter(
        (token): token is string => typeof token === 'string' && token.length > 0
      );
      const role = asString(data.role, 'user');
      return {
        email,
        name: asString(data.name, email),
        role,
        financeAccess: data.financeAccess === true || role === 'superadmin',
        tokens,
        prefs: parsePreferences(settings.prefs),
      };
    })
    .filter((member) => OPERATIONAL_ROLES.includes(member.role));
}

function wants(member: TeamMember, key: keyof NotificationPrefs): boolean {
  return Boolean(member.prefs[key]);
}

async function sendFcmToToken(
  token: string,
  notification: PlamNotification,
  accessToken: string,
  projectId: string
): Promise<{ ok: boolean; invalidToken: boolean }> {
  const dataPayload: Record<string, string> = {
    title: String(notification.title || 'PLAM').slice(0, 120),
    body: String(notification.body || '').slice(0, 400),
    url: notification.url || ADMIN_URL,
    tag: notification.tag || '',
    actions: JSON.stringify(notification.actions || []),
    acts: JSON.stringify(notification.acts || {}),
  };

  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token,
          data: dataPayload,
          webpush: {
            headers: {
              Urgency: 'high',
              TTL: String(notification.ttl || 3600),
            },
          },
        },
      }),
      cache: 'no-store',
    }
  );

  if (response.ok) return { ok: true, invalidToken: false };

  let errorStatus = '';
  let errorCode = '';
  try {
    const payload: FcmErrorPayload = await response.json();
    errorStatus = payload.error?.status || '';
    errorCode =
      payload.error?.details?.find(
        (detail) => typeof detail.errorCode === 'string' && detail.errorCode.length > 0
      )?.errorCode || '';
  } catch {
    // Ignore non-JSON FCM error bodies.
  }

  const invalidToken =
    response.status === 404 || errorStatus === 'NOT_FOUND' || errorCode === 'UNREGISTERED';
  return { ok: false, invalidToken };
}

async function removeInvalidTokens(email: string, invalidTokens: string[]): Promise<void> {
  try {
    const settings = await getDocument('notificationSettings', email);
    if (!settings) return;
    const currentTokens = Array.isArray(settings.data.tokens) ? settings.data.tokens : [];
    const remainingTokens = currentTokens.filter(
      (token) => typeof token === 'string' && token.length > 0 && !invalidTokens.includes(token)
    );
    await patchDocument('notificationSettings', email, { tokens: remainingTokens });
  } catch {
    // Token cleanup must never block notification delivery.
  }
}

/**
 * Sends a notification to the provided members' device tokens.
 *
 * @param members - Recipient members
 * @param notification - Push payload
 * @returns Number of successful deliveries
 */
async function sendToMembers(
  members: TeamMember[],
  notification: PlamNotification
): Promise<number> {
  const tokenEntries: Array<{ email: string; token: string }> = [];
  const seenTokens = new Set<string>();
  members.forEach((member) => {
    member.tokens.forEach((token) => {
      if (!token || seenTokens.has(token)) return;
      seenTokens.add(token);
      tokenEntries.push({ email: member.email, token });
    });
  });
  if (tokenEntries.length === 0) return 0;

  const [accessToken, projectId] = await Promise.all([
    getGoogleAccessToken(),
    Promise.resolve(getFirebaseProjectId()),
  ]);
  const results = await Promise.all(
    tokenEntries.map(async (entry) => ({
      entry,
      result: await sendFcmToToken(entry.token, notification, accessToken, projectId),
    }))
  );

  let successCount = 0;
  const invalidTokensByEmail = new Map<string, string[]>();
  results.forEach(({ entry, result }) => {
    if (result.ok) {
      successCount += 1;
      return;
    }
    if (!result.invalidToken) return;
    const invalidList = invalidTokensByEmail.get(entry.email) || [];
    invalidList.push(entry.token);
    invalidTokensByEmail.set(entry.email, invalidList);
  });

  await Promise.all(
    [...invalidTokensByEmail.entries()].map(([email, invalidTokens]) =>
      removeInvalidTokens(email, invalidTokens)
    )
  );

  return successCount;
}

function decodeBase64Url(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8');
}

async function getGoogleCertificates(): Promise<Record<string, string>> {
  if (certificateCache.expiresAt > Date.now() + 60000) {
    return certificateCache.certificates;
  }

  const response = await fetch(FIREBASE_CERT_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Could not fetch Google identity certificates (${response.status})`);
  }
  const certificates: Record<string, string> = await response.json();
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  certificateCache = {
    certificates,
    expiresAt: Date.now() + maxAgeSeconds * 1000,
  };
  return certificates;
}

/**
 * Verifies a Firebase ID token locally using Google's public certificates.
 *
 * @param idToken - Firebase auth ID token
 * @returns Verified uid/email or null when invalid
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  try {
    const tokenParts = idToken.split('.');
    if (tokenParts.length !== 3) return null;

    const header: IdentityTokenHeader = JSON.parse(decodeBase64Url(tokenParts[0]));
    const payload: IdentityTokenPayload = JSON.parse(decodeBase64Url(tokenParts[1]));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const projectId = getFirebaseProjectId();
    const certificates = await getGoogleCertificates();
    const certificate = certificates[header.kid];
    if (!certificate) return null;

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${tokenParts[0]}.${tokenParts[1]}`);
    verifier.end();
    const signature = Buffer.from(tokenParts[2], 'base64url');
    const publicKey = new X509Certificate(certificate).publicKey;
    if (!verifier.verify(publicKey, signature)) return null;

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + 300) return null;
    if (!payload.sub || typeof payload.email !== 'string') return null;

    return { uid: payload.sub, email: payload.email.toLowerCase() };
  } catch {
    return null;
  }
}

const AVISO_TITLES: Partial<Record<keyof NotificationPrefs, string>> = {
  urg: '🚨 Urgente',
  adop: '🎉 Adopciones y bajas',
  lev: '🚗 Para levantar',
  ev: '🎪 Eventos',
  web: '🔄 Cambios en la web',
  chat: '💬 Chat de PLAM',
};

/**
 * Sends notifications after a notice/chat message is created. Released-slot
 * notices use the special `tipo: 'liberado'` payload to notify other members
 * with a "Reservarlo" action.
 *
 * @param avisoId - Firestore notice document ID
 * @returns Number of successful deliveries
 */
export async function handleAvisoCreated(avisoId: string): Promise<number> {
  const record = await getDocument('avisos', avisoId);
  if (!record) return 0;
  const data = record.data;
  const tipo = asString(data.tipo, data.urg ? 'urg' : 'chat');
  const kind = asString(data.kind);
  const authorEmail = asString(data.a).toLowerCase();

  if (tipo === 'liberado') {
    const turnoId = asString(data.turnoId);
    const hora = asString(data.hora);
    const fecha = asString(data.fecha);
    if (!turnoId || !hora || !fecha) return 0;

    const clock = getAgendaNow();
    const members = await loadOperationalMembers();
    const recipients = members.filter(
      (member) => member.email !== authorEmail && wants(member, 'liberado')
    );
    const whenLabel = fecha === clock.fecha ? 'Hoy' : `El ${formatDateKey(fecha)}`;
    const targetUrl = `${ADMIN_URL}/agenda?tomar=${encodeURIComponent(turnoId)}`;
    return sendToMembers(recipients, {
      title: `🔓 Se liberó el horario de las ${hora}`,
      body: `${whenLabel} a las ${hora} quedó libre para publicar. ¿Lo querés?`,
      url: targetUrl,
      tag: `lib-${turnoId}`,
      actions: [{ action: 'tomar', title: 'Reservarlo' }],
      acts: { tomar: targetUrl },
      ttl: 3 * 3600,
    });
  }

  const isUrgent = data.urg === true || tipo === 'urg' || tipo === 'urgentes';
  const category: keyof NotificationPrefs = isUrgent
    ? 'urg'
    : kind === 'lev' || tipo === 'lev'
      ? 'lev'
      : kind === 'ev' || tipo === 'ev'
        ? 'ev'
        : kind === 'adop' || tipo === 'adop'
          ? 'adop'
          : tipo === 'seguimiento'
            ? 'seguimientos'
            : tipo === 'web'
              ? 'web'
              : 'chat';

  const members = await loadOperationalMembers();
  const recipients = members.filter(
    (member) =>
      member.email !== authorEmail &&
      (wants(member, category) || (category !== 'chat' && wants(member, 'chat')))
  );
  const authorName =
    members.find((member) => member.email === authorEmail)?.name || asString(data.aName) || '';
  const baseTitle = AVISO_TITLES[category] || AVISO_TITLES.chat || 'PLAM';
  const title = `${baseTitle}${authorName ? ' · ' + authorName : ''}`;
  const animalId = asString(data.animalId);
  const referenceId = asString(data.ref);
  const targetUrl =
    category === 'lev'
      ? `${ADMIN_URL}/insumos?mode=levantar`
      : category === 'ev'
        ? `${ADMIN_URL}/agenda?mode=events${referenceId ? `&event=${encodeURIComponent(referenceId)}` : ''}`
        : animalId
          ? `${ADMIN_URL}/casos?animal=${encodeURIComponent(animalId)}`
          : `${ADMIN_URL}/avisos`;

  return sendToMembers(recipients, {
    title,
    body: asString(data.txt),
    url: targetUrl,
    tag: `aviso-${avisoId}`,
  });
}

/**
 * Sends notifications when a new case/animal is created from the admin app.
 *
 * @param animalId - Firestore animal document ID
 * @param actorEmail - Member who created the case
 * @returns Number of successful deliveries
 */
export async function handleCasoCreated(animalId: string, actorEmail: string): Promise<number> {
  const [animal, privateInfo] = await Promise.all([
    getDocument('animals', animalId),
    getDocument('animalPrivateInfo', animalId),
  ]);
  if (!animal) return 0;

  const members = await loadOperationalMembers();
  const recipients = members.filter(
    (member) => member.email !== actorEmail.toLowerCase() && wants(member, 'caso')
  );
  const animalName = asString(animal.data.name, 'Sin nombre');
  const privateData = privateInfo?.data || {};
  const details = [
    asString(animal.data.species),
    asString(animal.data.litterName),
    asString(privateData.zona),
  ]
    .filter(Boolean)
    .join(' · ');
  const authorName =
    members.find((member) => member.email === actorEmail.toLowerCase())?.name || '';
  const body = `${details}${authorName ? ` — lo cargó ${authorName}` : ''}`;

  return sendToMembers(recipients, {
    title: `🐾 Caso nuevo: ${animalName}`,
    body,
    url: `${ADMIN_URL}/casos?animal=${encodeURIComponent(animalId)}`,
    tag: `caso-${animalId}`,
  });
}

/**
 * Sends notifications to finance-enabled members after a receipt is uploaded.
 *
 * @param colabId - Firestore receipt document ID
 * @returns Number of successful deliveries
 */
export async function handleColabCreated(colabId: string): Promise<number> {
  const record = await getDocument('colab', colabId);
  if (!record) return 0;
  const data = record.data;
  const authorEmail = asString(data.a).toLowerCase();
  const amount = asNumber(data.monto);
  const donor = asString(data.donante);

  const members = await loadOperationalMembers();
  const recipients = members.filter(
    (member) => member.financeAccess && member.email !== authorEmail && wants(member, 'colab')
  );
  const authorName = members.find((member) => member.email === authorEmail)?.name || '';
  const formattedAmount = `$ ${Math.round(amount).toLocaleString('es-UY')}`;

  return sendToMembers(recipients, {
    title: amount
      ? `💚 Comprobante para verificar: ${formattedAmount}`
      : '💚 Nuevo comprobante para verificar',
    body: `${donor || 'Comprobante nuevo'}${authorName ? ' · subió ' + authorName : ''}`,
    url: `${ADMIN_URL}/colaboraciones`,
    tag: `colab-${colabId}`,
  });
}

/**
 * Runs scheduled notifications:
 * - 30 minute agenda reminders (safe to call every 5 minutes).
 * - Daily adoption follow-up summary once per day after 9:05 in Montevideo.
 *
 * @returns Counters for observability
 */
export async function runScheduledNotifications(): Promise<ScheduledRunResult> {
  const clock = getAgendaNow();
  let remindersSent = 0;
  let followUpsSent = 0;

  const todayTurnos = await queryCollection('turnos', {
    where: { field: 'fecha', operator: 'EQUAL', value: clock.fecha },
  });
  const pendingReminders = todayTurnos.filter((record) => {
    const data = record.data;
    const estado = asString(data.estado);
    if (data.recordado || ['publicado', 'programado', 'nopub'].includes(estado)) return false;
    const hora = asString(data.hora);
    const [hoursPart, minutesPart] = hora.split(':').map(Number);
    const remaining = (Number(hoursPart) || 0) * 60 + (Number(minutesPart) || 0) - clock.minutes;
    return remaining >= 0 && remaining <= 35;
  });

  if (pendingReminders.length > 0) {
    const members = await loadOperationalMembers();
    for (const record of pendingReminders) {
      const data = record.data;
      const authorEmail = asString(data.a).toLowerCase();
      const hora = asString(data.hora);
      const member = members.find((item) => item.email === authorEmail);
      if (member && wants(member, 'recordatorio')) {
        let detail = asString(data.txt);
        const animalId = asString(data.animalId);
        if (animalId) {
          const animal = await getDocument('animals', animalId);
          if (animal) {
            const animalName = asString(animal.data.name);
            detail = animalName + (detail ? ` — ${detail}` : '');
          }
        }
        const releaseUrl = `${ADMIN_URL}/agenda?liberar=${encodeURIComponent(record.id)}`;
        const sent = await sendToMembers([member], {
          title: `⏰ Tu publicación es a las ${hora}`,
          body: `${detail ? detail + '. ' : ''}Si no llegás, liberá el horario para que lo tome otra.`,
          url: `${ADMIN_URL}/agenda`,
          tag: `rec-${record.id}`,
          actions: [
            { action: 'ok', title: 'Sí, llego' },
            { action: 'liberar', title: 'No llego: liberar' },
          ],
          acts: { ok: `${ADMIN_URL}/agenda`, liberar: releaseUrl },
          ttl: 2 * 3600,
        });
        if (sent > 0) remindersSent += 1;
      }
      await patchDocument('turnos', record.id, {
        recordado: true,
        recordadoT: Date.now(),
      });
    }
  }

  if (clock.minutes >= 9 * 60 + 5) {
    const state = await getDocument('config', 'plamCronState');
    const lastSummaryDate = asString(state?.data.lastFollowUpSummaryDate);
    if (lastSummaryDate !== clock.fecha) {
      const privateRecords = await queryCollection('animalPrivateInfo', {
        where: { field: 'isAdopted', operator: 'EQUAL', value: true },
      });
      const dueCases = privateRecords.filter((record) => {
        const data = record.data;
        const nextFollowUpDate = asNumber(data.nextFollowUpDate);
        return (
          data.followUpStatus !== 'closed' && nextFollowUpDate > 0 && nextFollowUpDate <= Date.now()
        );
      });

      if (dueCases.length > 0) {
        const names =
          dueCases
            .slice(0, 6)
            .map((record) => asString(record.data.name, 'Sin nombre'))
            .join(', ') + (dueCases.length > 6 ? '…' : '');
        const members = await loadOperationalMembers();
        const recipients = members.filter((member) => wants(member, 'seguimientos'));
        const sent = await sendToMembers(recipients, {
          title:
            dueCases.length === 1
              ? '📅 Hoy toca 1 seguimiento'
              : `📅 Hoy tocan ${dueCases.length} seguimientos`,
          body: names,
          url: `${ADMIN_URL}/seguimientos`,
          tag: `seg-${clock.fecha}`,
          ttl: 12 * 3600,
        });
        if (sent > 0) followUpsSent = 1;
      }

      await patchDocument('config', 'plamCronState', {
        lastFollowUpSummaryDate: clock.fecha,
        updatedAt: Date.now(),
      });
    }
  }

  return { remindersSent, followUpsSent };
}
