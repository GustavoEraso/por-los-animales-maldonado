'use client';

import { useEffect, useMemo, useState } from 'react';
import AdminDialog from '@/components/AdminDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { handleToast } from '@/lib/handleToast';
import generateId from '@/lib/generateId';
import { formatDateKey, getTodayKeyUY } from '@/lib/adminFormat';
import { normalizeManager } from '@/lib/data/seguimientos';
import {
  ADMIN_CARD_CLASS,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PANEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SMALL_BUTTON,
  ADMIN_TEXTAREA_CLASS,
} from '@/lib/adminUi';
import type {
  Animal,
  PrivateInfoType,
  UserType,
  VaccineLitterType,
  VaccineSettingsType,
} from '@/types';
import { logger } from '@/lib/logger';

const DEFAULT_VACCINE_SINCE = Date.parse('2026-12-15T03:00:00Z');
const DEFAULT_MAIL_FROM = 'porlosanimalesmaldo@gmail.com';

interface MailDraftContext {
  litterKeys: string[];
}

interface VaccineGroup {
  key: string;
  litterId: string;
  label: string;
  fecha: string;
  cant: number;
  animalIds: string[];
  resp: string;
  status: 'pedir' | 'pedida' | 'retirada';
  pedido?: string;
  retiro?: string;
  nota?: string;
}

function normalizeText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitEmails(value: string): string[] {
  return String(value || '')
    .split(/[\s,;]+/)
    .map((email) => email.trim())
    .filter((email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
}

function getDateKeyFromTimestamp(timestamp: number): string {
  if (!timestamp) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Montevideo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const values: Record<string, string> = {};
  parts.forEach((part) => {
    values[part.type] = part.value;
  });
  return `${values.year}-${values.month}-${values.day}`;
}

function getLitterStatus(litterDoc: VaccineLitterType | undefined): VaccineGroup['status'] {
  if (!litterDoc) return 'pedir';
  if (litterDoc.retiro) return 'retirada';
  if (litterDoc.pedido) return 'pedida';
  return 'pedir';
}

function formatShortDate(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return day ? `${day}/${month}/${year.slice(2)}` : dateKey;
}

/**
 * Vaccination requests section inside Contabilidad. Litters are derived from
 * the real animal litters created in the admin app; only the vaccine request
 * status (requested / picked up / notes) is stored here.
 */
export default function VaccinesSection(): React.ReactElement {
  const { currentUser } = useAuth();
  const [showOld, setShowOld] = useState<boolean>(false);
  const [disabledLitterKeys, setDisabledLitterKeys] = useState<string[]>([]);
  const [retireGroup, setRetireGroup] = useState<VaccineGroup | null>(null);
  const [retireForm, setRetireForm] = useState({ retiro: getTodayKeyUY(), nota: '' });
  const [configOpen, setConfigOpen] = useState<boolean>(false);
  const [configForm, setConfigForm] = useState({
    mails: '',
    desde_mail: DEFAULT_MAIL_FROM,
    ultimo: '',
  });
  const [mailContext, setMailContext] = useState<MailDraftContext | null>(null);
  const [mailSubject, setMailSubject] = useState<string>('');
  const [mailBody, setMailBody] = useState<string>('');
  const [askFood, setAskFood] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [settings, setSettings] = useState<VaccineSettingsType>({
    mails: '',
    desde_mail: DEFAULT_MAIL_FROM,
    desde: DEFAULT_VACCINE_SINCE,
    ultimo: '',
  });

  const { items: animals } = useFirestoreCollection<Animal>('animals', { limitCount: 2000 });
  const { items: privateInfos } = useFirestoreCollection<PrivateInfoType>('animalPrivateInfo', {
    limitCount: 2000,
  });
  const { items: litters } = useFirestoreCollection<VaccineLitterType>('vaccineLitters', {
    limitCount: 500,
  });
  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });

  const todayKey = getTodayKeyUY();
  const myName = currentUser?.name || 'Una integrante';

  useEffect(() => {
    let isActive = true;
    const loadSettings = async (): Promise<void> => {
      try {
        const stored = await getFirestoreDocById<VaccineSettingsType>({
          currentCollection: 'config',
          id: 'vaccineSettings',
          logNotFound: false,
        });
        if (!isActive) return;
        if (stored) {
          setSettings({
            mails: stored.mails || '',
            desde_mail: stored.desde_mail || DEFAULT_MAIL_FROM,
            desde: stored.desde || DEFAULT_VACCINE_SINCE,
            ultimo: stored.ultimo || '',
          });
        }
      } catch {
        // Keep defaults when config is not created yet.
      }
    };
    void loadSettings();
    return () => {
      isActive = false;
    };
  }, []);

  const privateInfoById = useMemo(() => {
    const map = new Map<string, PrivateInfoType>();
    privateInfos.forEach((info) => map.set(info.id, info));
    return map;
  }, [privateInfos]);

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id.toLowerCase(), user.name || ''));
    return map;
  }, [users]);

  const recipientEmails = useMemo(() => splitEmails(settings.mails || ''), [settings.mails]);

  const litterDocsByKey = useMemo(() => {
    const map = new Map<string, VaccineLitterType>();
    litters.forEach((litterDoc) => {
      if (litterDoc.litterKey) map.set(litterDoc.litterKey, litterDoc);
    });
    return map;
  }, [litters]);

  const allGroups = useMemo<VaccineGroup[]>(() => {
    const since = Number(settings.desde) || DEFAULT_VACCINE_SINCE;
    const grouped = new Map<
      string,
      {
        key: string;
        litterId: string;
        label: string;
        fechaTimestamp: number;
        cant: number;
        animalIds: string[];
        resp: string;
      }
    >();

    animals.forEach((animal) => {
      if (animal.isDeleted || animal.lifeStage !== 'cachorro') return;
      const privateInfo = privateInfoById.get(animal.id);
      if (privateInfo?.isAdopted) return;
      if (animal.status === 'adoptado' || animal.status === 'fallecido') return;
      const ingreso = Number(animal.waitingSince || 0);
      if (!showOld && ingreso < since) return;

      const litterId = String(animal.litterId || '').trim();
      const litterName = String(animal.litterName || '').trim();
      const key = litterId
        ? `litterId:${litterId}`
        : litterName
          ? `litterName:${normalizeText(litterName)}`
          : `animal:${animal.id}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.cant += 1;
        existing.animalIds.push(animal.id);
        if (ingreso > 0 && (!existing.fechaTimestamp || ingreso < existing.fechaTimestamp)) {
          existing.fechaTimestamp = ingreso;
        }
        return;
      }
      const managerId = normalizeManager(privateInfo?.caseManager)[0] || '';
      const resp = managerId ? userNameByEmail.get(managerId.toLowerCase()) || managerId : '';
      grouped.set(key, {
        key,
        litterId,
        label: litterName || animal.name || 'Sin nombre',
        fechaTimestamp: ingreso,
        cant: 1,
        animalIds: [animal.id],
        resp,
      });
    });

    return [...grouped.values()]
      .map((group) => {
        const statusDoc = litterDocsByKey.get(group.key);
        return {
          key: group.key,
          litterId: group.litterId,
          label: group.label,
          fecha: getDateKeyFromTimestamp(group.fechaTimestamp) || todayKey,
          cant: group.cant,
          animalIds: group.animalIds,
          resp: group.resp,
          status: getLitterStatus(statusDoc),
          pedido: statusDoc?.pedido || '',
          retiro: statusDoc?.retiro || '',
          nota: statusDoc?.nota || '',
        };
      })
      .sort(
        (firstGroup, secondGroup) =>
          String(firstGroup.fecha || '').localeCompare(String(secondGroup.fecha || '')) ||
          firstGroup.label.localeCompare(secondGroup.label, 'es')
      );
  }, [
    animals,
    privateInfoById,
    litterDocsByKey,
    settings.desde,
    showOld,
    todayKey,
    userNameByEmail,
  ]);

  const pendingGroups = useMemo(
    () => allGroups.filter((group) => group.status === 'pedir'),
    [allGroups]
  );
  const requestedGroups = useMemo(
    () => allGroups.filter((group) => group.status === 'pedida'),
    [allGroups]
  );
  const retiredGroups = useMemo(
    () =>
      allGroups
        .filter((group) => group.status === 'retirada')
        .sort((firstGroup, secondGroup) =>
          String(secondGroup.fecha || '').localeCompare(String(firstGroup.fecha || ''))
        )
        .slice(0, 80),
    [allGroups]
  );

  const selectedPendingGroups = pendingGroups.filter(
    (group) => !disabledLitterKeys.includes(group.key)
  );
  const pendingDoses = pendingGroups.reduce((total, group) => total + Number(group.cant || 0), 0);
  const requestedDoses = requestedGroups.reduce(
    (total, group) => total + Number(group.cant || 0),
    0
  );
  const selectedDoses = selectedPendingGroups.reduce(
    (total, group) => total + Number(group.cant || 0),
    0
  );

  const toggleLitterSelection = (groupKey: string, checked: boolean): void => {
    setDisabledLitterKeys((previous) =>
      checked ? previous.filter((key) => key !== groupKey) : [...previous, groupKey]
    );
  };

  const upsertLitterStatus = async (
    group: VaccineGroup,
    patch: Partial<VaccineLitterType>
  ): Promise<void> => {
    if (!currentUser) return;
    const existingDoc = litters.find((litterDoc) => litterDoc.litterKey === group.key);
    const docId = existingDoc?.id || generateId();
    await postFirestoreData({
      data: {
        litterKey: group.key,
        ...(group.litterId ? { litterId: group.litterId } : {}),
        ...patch,
        ...(existingDoc ? {} : { a: currentUser.id, aName: currentUser.name, t: Date.now() }),
      },
      currentCollection: 'vaccineLitters',
      id: docId,
    });
  };

  const buildLitterMail = (
    targetLitters: VaccineGroup[],
    totalDoses: number,
    includeFood: boolean
  ): { subject: string; body: string } => {
    const lastOrder =
      [...litters]
        .map((litterDoc) => litterDoc.pedido)
        .filter((value): value is string => Boolean(value))
        .sort()
        .pop() ||
      settings.ultimo ||
      '2026-12-08';
    const subject = `Solicitud ${totalDoses} primera${totalDoses === 1 ? '' : 's'} dosis${includeFood ? ' y alimento' : ''}`;
    const foodParagraph = includeFood
      ? '\n\nTambién pedimos autorización para retirar las bolsas de alimento mensuales, si es posible todas de perro ya que gatos no tenemos muchos y contamos con algo de stock.'
      : '';
    const body = `Estimados buenos días, espero se encuentren muy bien.\n\nDesde el último pedido (${formatShortDate(lastOrder)}) hasta ahora ${
      totalDoses === 1 ? 'nos ha ingresado 1 cachorro' : `nos han ingresado ${totalDoses} cachorros`
    }, por lo que solicitamos autorización para retirar esa cantidad de primeras dosis.${foodParagraph}\n\n${targetLitters
      .map(
        (litter) =>
          `• ${litter.label}: ${litter.cant} cachorro${Number(litter.cant) === 1 ? '' : 's'} (ingresó el ${formatDateKey(litter.fecha)})`
      )
      .join('\n')}\n\nDesde ya muchas gracias.\n\nSaludos,\n${myName}`;
    return { subject, body };
  };

  const openLitterMail = (): void => {
    if (selectedPendingGroups.length === 0) {
      handleToast({ type: 'warning', title: 'Elegí al menos una camada', text: '' });
      return;
    }
    if (recipientEmails.length === 0) {
      handleToast({
        type: 'warning',
        title: 'Faltan los mails de la intendencia',
        text: 'Cargalos en “⚙️ Mails de la intendencia”.',
      });
      return;
    }
    const targetLitters = [...selectedPendingGroups].sort((firstLitter, secondLitter) =>
      String(firstLitter.fecha || '').localeCompare(String(secondLitter.fecha || ''))
    );
    const totalDoses = targetLitters.reduce((total, group) => total + Number(group.cant || 0), 0);
    const draft = buildLitterMail(targetLitters, totalDoses, false);
    setAskFood(false);
    setMailSubject(draft.subject);
    setMailBody(draft.body);
    setMailContext({ litterKeys: targetLitters.map((group) => group.key) });
  };

  const handleToggleAskFood = (checked: boolean): void => {
    setAskFood(checked);
    if (!mailContext) return;
    const targetLitters = allGroups.filter((group) => mailContext.litterKeys.includes(group.key));
    const totalDoses = targetLitters.reduce((total, group) => total + Number(group.cant || 0), 0);
    const draft = buildLitterMail(targetLitters, totalDoses, checked);
    setMailSubject(draft.subject);
    setMailBody(draft.body);
  };

  const handleMarkMailSent = async (): Promise<void> => {
    if (!mailContext || !currentUser) return;
    setIsSaving(true);
    try {
      const targetLitters = allGroups.filter((group) => mailContext.litterKeys.includes(group.key));
      await Promise.all(
        targetLitters.map((group) =>
          upsertLitterStatus(group, {
            pedido: todayKey,
            pA: currentUser.id,
            pAName: currentUser.name,
          })
        )
      );
      handleToast({ type: 'success', title: 'Marcadas como pedidas', text: '' });
      setDisabledLitterKeys([]);
      setMailContext(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'MARK_VACCINE_LITTERS_ERROR',
        message: 'Error marking litters as requested:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveRetire = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!retireGroup) return;
    if (!retireForm.retiro) {
      handleToast({ type: 'warning', title: 'Falta la fecha', text: 'Poné cuándo se retiraron.' });
      return;
    }
    setIsSaving(true);
    try {
      await upsertLitterStatus(retireGroup, {
        retiro: retireForm.retiro,
        nota: retireForm.nota.trim(),
      });
      handleToast({ type: 'success', title: 'Marcadas como retiradas', text: '' });
      setRetireGroup(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'RETIRE_VACCINE_LITTER_ERROR',
        message: 'Error marking litter as retired:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveConfig = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const nextSettings: VaccineSettingsType = {
        mails: configForm.mails.trim(),
        desde_mail: configForm.desde_mail.trim() || DEFAULT_MAIL_FROM,
        desde: Number(settings.desde) || DEFAULT_VACCINE_SINCE,
        ultimo: configForm.ultimo.trim(),
      };
      await postFirestoreData({
        data: nextSettings,
        currentCollection: 'config',
        id: 'vaccineSettings',
      });
      setSettings(nextSettings);
      setConfigOpen(false);
      handleToast({ type: 'success', title: 'Mails guardados', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_VACCINE_SETTINGS_ERROR',
        message: 'Error saving vaccine settings:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const mailRecipients = recipientEmails.join(',');
  const mailtoUrl = `mailto:${mailRecipients}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(mailRecipients)}&su=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
  const mailFrom = settings.desde_mail || DEFAULT_MAIL_FROM;

  const renderGroupRow = (
    group: VaccineGroup,
    selectable: boolean,
    showRetireButton: boolean
  ): React.ReactElement => {
    const metaParts = [
      `Entró ${formatDateKey(group.fecha)}`,
      group.resp ? group.resp : '',
      group.pedido ? `pedidas ${formatDateKey(group.pedido)}` : '',
      group.retiro ? `retiradas ${formatDateKey(group.retiro)}` : '',
    ].filter(Boolean);
    return (
      <article key={group.key} className={`${ADMIN_CARD_CLASS} flex items-center gap-3`}>
        {selectable && (
          <input
            type="checkbox"
            checked={!disabledLitterKeys.includes(group.key)}
            onChange={(event) => toggleLitterSelection(group.key, event.target.checked)}
            className="admin-checkbox h-5 w-5 shrink-0"
            aria-label={`Incluir ${group.label}`}
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-extrabold text-ink">
            {group.label} · {Number(group.cant || 0)} vacuna
            {Number(group.cant || 0) === 1 ? '' : 's'}
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-ink/60">{metaParts.join(' · ')}</p>
          {group.nota && (
            <p className="mt-1 whitespace-pre-wrap text-xs font-semibold text-ink/70">
              {group.nota}
            </p>
          )}
          {group.status === 'retirada' && group.retiro && (
            <p className="mt-1 text-[11px] font-extrabold text-green-forest">
              ✅ Retiradas el {formatDateKey(group.retiro)}
            </p>
          )}
        </div>
        {showRetireButton && (
          <button
            type="button"
            onClick={() => {
              setRetireGroup(group);
              setRetireForm({ retiro: todayKey, nota: group.nota || '' });
            }}
            className={ADMIN_SMALL_BUTTON}
          >
            Retiradas
          </button>
        )}
      </article>
    );
  };

  return (
    <section className="flex flex-col gap-5">
      <p className="text-sm font-semibold text-ink/65">
        Las camadas se arman solas con los cachorros cargados desde Casos. Acá solo se registra el
        pedido de primeras dosis a la intendencia y su retiro.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={openLitterMail}
          disabled={selectedPendingGroups.length === 0}
          className={ADMIN_PRIMARY_BUTTON}
        >
          ✉️ Pedir {selectedDoses} vacuna{selectedDoses === 1 ? '' : 's'}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfigForm({
              mails: settings.mails || '',
              desde_mail: settings.desde_mail || DEFAULT_MAIL_FROM,
              ultimo: settings.ultimo || '',
            });
            setConfigOpen(true);
          }}
          className={ADMIN_GHOST_BUTTON}
        >
          ⚙️ Mails de la intendencia
        </button>
      </div>

      {recipientEmails.length === 0 && (
        <p className="text-xs font-extrabold text-signal">
          Todavía no están cargados los mails de la intendencia: tocá “⚙️ Mails de la intendencia”.
        </p>
      )}

      <div>
        <h3 className="mb-2 font-display text-lg font-extrabold text-ink">
          Por pedir: {pendingDoses} vacuna{pendingDoses === 1 ? '' : 's'}{' '}
          <span className="text-sm font-semibold text-ink/55">
            ({pendingGroups.length} camada{pendingGroups.length === 1 ? '' : 's'})
          </span>
        </h3>
        {pendingGroups.length === 0 ? (
          <div className="admin-empty">
            <p className="font-bold">No hay camadas por pedir. 🎉</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pendingGroups.map((group) => renderGroupRow(group, true, false))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 font-display text-lg font-extrabold text-ink">
          Pedidas, falta retirar: {requestedDoses} vacuna
          {requestedDoses === 1 ? '' : 's'}{' '}
          <span className="text-sm font-semibold text-ink/55">
            ({requestedGroups.length} camada{requestedGroups.length === 1 ? '' : 's'})
          </span>
        </h3>
        {requestedGroups.length === 0 ? (
          <p className="text-sm font-semibold text-ink/55">Nada pendiente de retirar.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {requestedGroups.map((group) => renderGroupRow(group, false, true))}
          </div>
        )}
      </div>

      {retiredGroups.length > 0 && (
        <details className={ADMIN_PANEL_CLASS}>
          <summary className="cursor-pointer font-display text-base font-extrabold text-ink">
            Ya retiradas ({retiredGroups.length})
          </summary>
          <div className="mt-3 flex flex-col gap-2">
            {retiredGroups.map((group) => renderGroupRow(group, false, false))}
          </div>
        </details>
      )}

      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          checked={showOld}
          onChange={(event) => setShowOld(event.target.checked)}
          className="admin-checkbox"
        />
        Incluir también cachorros que ya estaban antes
      </label>

      <AdminDialog
        isOpen={retireGroup !== null}
        title="Vacunas retiradas"
        onClose={() => setRetireGroup(null)}
      >
        {retireGroup && (
          <form onSubmit={(event) => void handleSaveRetire(event)} className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-ink/65">
              {retireGroup.label} · {Number(retireGroup.cant || 0)} cachorros
            </p>
            <div>
              <label htmlFor="vc-retire-date" className={ADMIN_LABEL_CLASS}>
                Fecha en que se retiraron
              </label>
              <input
                id="vc-retire-date"
                type="date"
                required
                value={retireForm.retiro}
                onChange={(event) => setRetireForm({ ...retireForm, retiro: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vc-retire-note" className={ADMIN_LABEL_CLASS}>
                ¿Quién las levantó y dónde quedaron?
              </label>
              <textarea
                id="vc-retire-note"
                rows={3}
                value={retireForm.nota}
                onChange={(event) => setRetireForm({ ...retireForm, nota: event.target.value })}
                placeholder="Ej.: Pau las levantó y las deja en lo de Nathy"
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRetireGroup(null)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
                {isSaving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={configOpen}
        title="Mails de la intendencia"
        onClose={() => setConfigOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveConfig(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="vc-mails" className={ADMIN_LABEL_CLASS}>
              Mails de la intendencia
            </label>
            <textarea
              id="vc-mails"
              rows={2}
              value={configForm.mails}
              onChange={(event) => setConfigForm({ ...configForm, mails: event.target.value })}
              placeholder="nombre@maldonado.gub.uy"
              className={ADMIN_TEXTAREA_CLASS}
            />
            <p className="mt-1 text-xs font-semibold text-ink/55">
              A quiénes se les manda el pedido de vacunas. Uno por línea o separados por coma.
            </p>
          </div>
          <div>
            <label htmlFor="vc-from" className={ADMIN_LABEL_CLASS}>
              Se manda desde
            </label>
            <input
              id="vc-from"
              type="email"
              value={configForm.desde_mail}
              onChange={(event) => setConfigForm({ ...configForm, desde_mail: event.target.value })}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="vc-last-order" className={ADMIN_LABEL_CLASS}>
              Fecha del último pedido (opcional)
            </label>
            <input
              id="vc-last-order"
              type="date"
              value={configForm.ultimo}
              onChange={(event) => setConfigForm({ ...configForm, ultimo: event.target.value })}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
              {isSaving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        isOpen={mailContext !== null}
        title="✉️ Mail a la intendencia"
        onClose={() => setMailContext(null)}
        widthClass="max-w-3xl"
      >
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="vc-mail-to" className={ADMIN_LABEL_CLASS}>
              Para
            </label>
            <input
              id="vc-mail-to"
              type="text"
              readOnly
              value={recipientEmails.join(', ')}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-ink">
            <input
              type="checkbox"
              checked={askFood}
              onChange={(event) => handleToggleAskFood(event.target.checked)}
              className="admin-checkbox"
            />
            Pedir también el alimento mensual
          </label>
          <div>
            <label htmlFor="vc-mail-subject" className={ADMIN_LABEL_CLASS}>
              Asunto
            </label>
            <input
              id="vc-mail-subject"
              type="text"
              value={mailSubject}
              onChange={(event) => setMailSubject(event.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="vc-mail-body" className={ADMIN_LABEL_CLASS}>
              Mensaje (lo podés cambiar)
            </label>
            <textarea
              id="vc-mail-body"
              rows={12}
              value={mailBody}
              onChange={(event) => setMailBody(event.target.value)}
              className="min-h-64 w-full rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold focus:border-green-forest focus:outline-none"
            />
          </div>
          <div className="rounded-2xl border-2 border-sun bg-paper p-3">
            <strong className="block text-sm font-extrabold text-ink">Sale desde {mailFrom}</strong>
            <span className="text-xs font-semibold text-ink/65">
              Se abre tu app de correo con el mail ya escrito. Antes de enviar, fijate que en “De”
              esté esa cuenta.
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {gmailUrl && (
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={ADMIN_PRIMARY_BUTTON}
              >
                ✉️ Abrir el mail
              </a>
            )}
            {mailtoUrl && (
              <a
                href={mailtoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={ADMIN_GHOST_BUTTON}
              >
                Abrir en mi mail
              </a>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${mailSubject}\n\n${mailBody}`);
                  handleToast({ type: 'success', title: 'Texto copiado', text: '' });
                } catch {
                  handleToast({
                    type: 'warning',
                    title: 'No se pudo copiar',
                    text: 'Seleccioná el texto a mano.',
                  });
                }
              }}
              className={ADMIN_GHOST_BUTTON}
            >
              Copiar texto
            </button>
          </div>
          <p className="text-xs font-semibold text-ink/55">
            Cuando lo mandes, tocá el botón de abajo: así quedan como pedidas y no se piden dos
            veces.
          </p>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleMarkMailSent()}
            className={ADMIN_PRIMARY_BUTTON}
          >
            {isSaving ? 'Guardando…' : '✓ Ya lo mandé: marcar como pedidas'}
          </button>
        </div>
      </AdminDialog>
    </section>
  );
}
