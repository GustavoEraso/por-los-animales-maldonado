'use client';

import { useEffect, useMemo, useState } from 'react';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/firebase';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { handleToast } from '@/lib/handleToast';
import generateId from '@/lib/generateId';
import { formatDateKey, getTodayKeyUY } from '@/lib/adminFormat';
import { deriveCaseStage, isCaseStageOpen } from '@/lib/casos';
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
  VaccineRecordType,
  VaccineSettingsType,
} from '@/types';
import { logger } from '@/lib/logger';

const DEFAULT_VACCINE_SINCE = Date.parse('2026-12-15T03:00:00Z');
const DEFAULT_MAIL_FROM = 'porlosanimalesmaldo@gmail.com';

interface LitterFormState {
  camada: string;
  fecha: string;
  cant: string;
  resp: string;
  pedido: string;
  retiro: string;
  nota: string;
}

const EMPTY_LITTER_FORM: LitterFormState = {
  camada: '',
  fecha: getTodayKeyUY(),
  cant: '1',
  resp: '',
  pedido: '',
  retiro: '',
  nota: '',
};

interface MailDraftContext {
  litterIds: string[];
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

function getLitterStatus(litter: VaccineLitterType): 'pedir' | 'pedida' | 'retirada' {
  if (litter.retiro) return 'retirada';
  if (litter.pedido) return 'pedida';
  return 'pedir';
}

function formatShortDate(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return day ? `${day}/${month}/${year.slice(2)}` : dateKey;
}

/**
 * Vaccination requests section inside Contabilidad. Tracks litters waiting
 * for their first vaccine doses, builds the email for the local government
 * and suggests new puppies that are not in the list yet.
 */
export default function VaccinesSection(): React.ReactElement {
  const { currentUser } = useAuth();
  const [showOld, setShowOld] = useState<boolean>(false);
  const [disabledLitterIds, setDisabledLitterIds] = useState<string[]>([]);
  const [litterFormOpen, setLitterFormOpen] = useState<boolean>(false);
  const [editingLitter, setEditingLitter] = useState<VaccineLitterType | null>(null);
  const [litterForm, setLitterForm] = useState<LitterFormState>(EMPTY_LITTER_FORM);
  const [retireLitter, setRetireLitter] = useState<VaccineLitterType | null>(null);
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
  const [litterToDelete, setLitterToDelete] = useState<VaccineLitterType | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [settings, setSettings] = useState<VaccineSettingsType>({
    mails: '',
    desde_mail: DEFAULT_MAIL_FROM,
    desde: DEFAULT_VACCINE_SINCE,
    ultimo: '',
  });

  const { items: animals } = useFirestoreCollection<Animal>('animals', { limitCount: 1000 });
  const { items: privateInfos } = useFirestoreCollection<PrivateInfoType>('animalPrivateInfo', {
    limitCount: 1000,
  });
  const { items: records } = useFirestoreCollection<VaccineRecordType>('vaccineRecords', {
    limitCount: 1000,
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

  const recordById = useMemo(() => {
    const map = new Map<string, VaccineRecordType>();
    records.forEach((record) => map.set(record.id, record));
    return map;
  }, [records]);

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id.toLowerCase(), user.name || ''));
    return map;
  }, [users]);

  const recipientEmails = useMemo(() => splitEmails(settings.mails || ''), [settings.mails]);

  const responsableOptions = useMemo(() => {
    const names = new Set<string>();
    users.forEach((user) => {
      const name = String(user.name || '').trim();
      if (name) names.add(name);
    });
    litters.forEach((litter) => {
      const name = String(litter.resp || '').trim();
      if (name) names.add(name);
    });
    return [...names].sort((first, second) => first.localeCompare(second, 'es'));
  }, [users, litters]);

  const pendingLitters = useMemo(
    () =>
      litters
        .filter((litter) => getLitterStatus(litter) === 'pedir')
        .sort((firstLitter, secondLitter) =>
          String(firstLitter.fecha || '').localeCompare(String(secondLitter.fecha || ''))
        ),
    [litters]
  );
  const requestedLitters = useMemo(
    () =>
      litters
        .filter((litter) => getLitterStatus(litter) === 'pedida')
        .sort((firstLitter, secondLitter) =>
          String(firstLitter.fecha || '').localeCompare(String(secondLitter.fecha || ''))
        ),
    [litters]
  );
  const retiredLitters = useMemo(
    () =>
      litters
        .filter((litter) => getLitterStatus(litter) === 'retirada')
        .sort((firstLitter, secondLitter) =>
          String(secondLitter.fecha || '').localeCompare(String(firstLitter.fecha || ''))
        )
        .slice(0, 80),
    [litters]
  );

  interface SuggestedGroup {
    key: string;
    label: string;
    items: Array<{ animal: Animal; privateInfo?: PrivateInfoType }>;
  }

  const suggestedGroups = useMemo<SuggestedGroup[]>(() => {
    const since = Number(settings.desde) || DEFAULT_VACCINE_SINCE;
    const existingNames = new Set(litters.map((litter) => normalizeText(litter.camada)));
    const existingAnimalIds = new Set(
      litters.flatMap((litter) => (Array.isArray(litter.casos) ? litter.casos : []))
    );
    const grouped = new Map<string, SuggestedGroup>();
    animals.forEach((animal) => {
      if (animal.isDeleted || animal.lifeStage !== 'cachorro') return;
      const privateInfo = privateInfoById.get(animal.id);
      const stage = deriveCaseStage(animal, privateInfo);
      if (!isCaseStageOpen(stage)) return;
      const ingreso = Number(animal.waitingSince || 0);
      if (!showOld && ingreso < since) return;
      if (recordById.has(animal.id)) return;
      if (existingAnimalIds.has(animal.id)) return;
      const groupName = String(animal.litterName || '').trim();
      if (groupName && existingNames.has(normalizeText(groupName))) return;
      const key = groupName ? normalizeText(groupName) : `__${animal.id}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.items.push({ animal, privateInfo });
      } else {
        grouped.set(key, {
          key,
          label: groupName || animal.name || 'Sin nombre',
          items: [{ animal, privateInfo }],
        });
      }
    });
    return [...grouped.values()];
  }, [animals, privateInfoById, litters, recordById, settings.desde, showOld]);

  const selectedPendingLitters = pendingLitters.filter(
    (litter) => !disabledLitterIds.includes(litter.id)
  );
  const pendingDoses = pendingLitters.reduce(
    (total, litter) => total + Number(litter.cant || 0),
    0
  );
  const requestedDoses = requestedLitters.reduce(
    (total, litter) => total + Number(litter.cant || 0),
    0
  );
  const selectedDoses = selectedPendingLitters.reduce(
    (total, litter) => total + Number(litter.cant || 0),
    0
  );

  const toggleLitterSelection = (litterId: string, checked: boolean): void => {
    setDisabledLitterIds((previous) =>
      checked ? previous.filter((id) => id !== litterId) : [...previous, litterId]
    );
  };

  const markRecords = async (
    animalIds: string[],
    estado: VaccineRecordType['estado'],
    extra: Partial<VaccineRecordType> = {}
  ): Promise<boolean> => {
    if (!currentUser || animalIds.length === 0) return false;
    setIsSaving(true);
    try {
      await Promise.all(
        animalIds.map((animalId) =>
          postFirestoreData({
            data: {
              animalId,
              estado,
              ...extra,
              a: currentUser.id,
              aName: currentUser.name,
              t: Date.now(),
            },
            currentCollection: 'vaccineRecords',
            id: animalId,
          })
        )
      );
      return true;
    } catch (error) {
      logger({
        level: 'error',
        code: 'MARK_VACCINE_RECORDS_ERROR',
        message: 'Error marking vaccine records:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSuggestion = async (group: SuggestedGroup): Promise<void> => {
    if (!currentUser) return;
    setIsSaving(true);
    try {
      const firstItem = group.items[0];
      const dates = group.items
        .map((item) => getDateKeyFromTimestamp(Number(item.animal.waitingSince || 0)))
        .filter(Boolean)
        .sort();
      const managerId = String(normalizeManager(firstItem.privateInfo?.caseManager)[0] || '');
      const managerName =
        userNameByEmail.get(managerId.toLowerCase()) || managerId || currentUser.name;
      const litterId = generateId();
      await postFirestoreData({
        data: {
          camada: (firstItem.animal.litterName || firstItem.animal.name || 'Sin nombre').slice(
            0,
            80
          ),
          cant: group.items.length,
          fecha: dates[0] || todayKey,
          resp: managerName.slice(0, 60),
          pedido: '',
          retiro: '',
          nota: '',
          casos: group.items.map((item) => item.animal.id),
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
        },
        currentCollection: 'vaccineLitters',
        id: litterId,
      });
      handleToast({ type: 'success', title: 'Agregada a Por pedir', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'ADD_VACCINE_LITTER_ERROR',
        message: 'Error adding suggested litter:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDismissSuggestion = async (group: SuggestedGroup): Promise<void> => {
    const saved = await markRecords(
      group.items.map((item) => item.animal.id),
      'no',
      { fecha: todayKey }
    );
    if (saved) {
      handleToast({ type: 'success', title: 'Listo, no se sugiere más', text: '' });
    }
  };

  const buildLitterMail = (
    targetLitters: VaccineLitterType[],
    totalDoses: number,
    includeFood: boolean
  ): { subject: string; body: string } => {
    const lastOrder =
      [...litters]
        .map((litter) => litter.pedido)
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
          `• ${litter.camada}: ${litter.cant} cachorro${Number(litter.cant) === 1 ? '' : 's'} (ingresó el ${formatDateKey(litter.fecha)})`
      )
      .join('\n')}\n\nDesde ya muchas gracias.\n\nSaludos,\n${myName}`;
    return { subject, body };
  };

  const openLitterMail = (): void => {
    if (selectedPendingLitters.length === 0) {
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
    const targetLitters = [...selectedPendingLitters].sort((firstLitter, secondLitter) =>
      String(firstLitter.fecha || '').localeCompare(String(secondLitter.fecha || ''))
    );
    const totalDoses = targetLitters.reduce((total, litter) => total + Number(litter.cant || 0), 0);
    const draft = buildLitterMail(targetLitters, totalDoses, false);
    setAskFood(false);
    setMailSubject(draft.subject);
    setMailBody(draft.body);
    setMailContext({ litterIds: targetLitters.map((litter) => litter.id) });
  };

  const handleToggleAskFood = (checked: boolean): void => {
    setAskFood(checked);
    if (!mailContext) return;
    const targetLitters = litters.filter((litter) => mailContext.litterIds.includes(litter.id));
    const totalDoses = targetLitters.reduce((total, litter) => total + Number(litter.cant || 0), 0);
    const draft = buildLitterMail(targetLitters, totalDoses, checked);
    setMailSubject(draft.subject);
    setMailBody(draft.body);
  };

  const handleMarkMailSent = async (): Promise<void> => {
    if (!mailContext || !currentUser) return;
    setIsSaving(true);
    try {
      await Promise.all(
        mailContext.litterIds.map((litterId) =>
          postFirestoreData({
            data: {
              pedido: todayKey,
              pA: currentUser.id,
              pAName: currentUser.name,
            },
            currentCollection: 'vaccineLitters',
            id: litterId,
          })
        )
      );
      handleToast({ type: 'success', title: 'Marcadas como pedidas', text: '' });
      setDisabledLitterIds([]);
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

  const openCreateLitter = (): void => {
    setEditingLitter(null);
    setLitterForm({ ...EMPTY_LITTER_FORM, fecha: todayKey });
    setLitterFormOpen(true);
  };

  const openEditLitter = (litter: VaccineLitterType): void => {
    setEditingLitter(litter);
    setLitterForm({
      camada: litter.camada || '',
      fecha: litter.fecha || todayKey,
      cant: String(litter.cant ?? 1),
      resp: litter.resp || '',
      pedido: litter.pedido || '',
      retiro: litter.retiro || '',
      nota: litter.nota || '',
    });
    setLitterFormOpen(true);
  };

  const handleSaveLitter = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const camada = litterForm.camada.trim().slice(0, 80);
    if (!camada) {
      handleToast({ type: 'warning', title: 'Poné el nombre de la camada', text: '' });
      return;
    }
    setIsSaving(true);
    try {
      const data = {
        camada,
        fecha: litterForm.fecha || todayKey,
        cant: Math.max(1, Math.round(Number(litterForm.cant) || 1)),
        resp: litterForm.resp.trim().slice(0, 60),
        pedido: litterForm.pedido,
        retiro: litterForm.retiro,
        nota: litterForm.nota.trim(),
      };
      if (editingLitter) {
        await postFirestoreData({
          data,
          currentCollection: 'vaccineLitters',
          id: editingLitter.id,
        });
        handleToast({ type: 'success', title: 'Guardado', text: '' });
      } else {
        await postFirestoreData({
          data: { ...data, casos: [], a: currentUser.id, aName: currentUser.name, t: Date.now() },
          currentCollection: 'vaccineLitters',
          id: generateId(),
        });
        handleToast({ type: 'success', title: 'Camada agregada', text: '' });
      }
      setLitterFormOpen(false);
      setEditingLitter(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_VACCINE_LITTER_ERROR',
        message: 'Error saving vaccine litter:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveRetire = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!retireLitter) return;
    if (!retireForm.retiro) {
      handleToast({ type: 'warning', title: 'Falta la fecha', text: 'Poné cuándo se retiraron.' });
      return;
    }
    setIsSaving(true);
    try {
      await postFirestoreData({
        data: {
          retiro: retireForm.retiro,
          nota: retireForm.nota.trim(),
        },
        currentCollection: 'vaccineLitters',
        id: retireLitter.id,
      });
      handleToast({ type: 'success', title: 'Marcadas como retiradas', text: '' });
      setRetireLitter(null);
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

  const handleDeleteLitter = async (): Promise<void> => {
    if (!litterToDelete) return;
    setIsSaving(true);
    try {
      await deleteDoc(doc(db, 'vaccineLitters', litterToDelete.id));
      handleToast({ type: 'success', title: 'Borrada de la lista', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_VACCINE_LITTER_ERROR',
        message: 'Error deleting vaccine litter:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo borrar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
      setLitterToDelete(null);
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

  const renderLitterRow = (
    litter: VaccineLitterType,
    selectable: boolean,
    showRetireButton: boolean
  ): React.ReactElement => {
    const status = getLitterStatus(litter);
    const metaParts = [
      `Entró ${formatDateKey(litter.fecha)}`,
      litter.resp ? litter.resp : '',
      litter.pedido ? `pedidas ${formatDateKey(litter.pedido)}` : '',
      litter.retiro ? `retiradas ${formatDateKey(litter.retiro)}` : '',
    ].filter(Boolean);
    return (
      <article key={litter.id} className={`${ADMIN_CARD_CLASS} flex items-center gap-3`}>
        {selectable && (
          <input
            type="checkbox"
            checked={!disabledLitterIds.includes(litter.id)}
            onChange={(event) => toggleLitterSelection(litter.id, event.target.checked)}
            className="admin-checkbox h-5 w-5 shrink-0"
            aria-label={`Incluir ${litter.camada || 'camada'}`}
          />
        )}
        <button
          type="button"
          onClick={() => openEditLitter(litter)}
          className="min-w-0 flex-1 text-left"
        >
          <h3 className="font-display text-base font-extrabold text-ink">
            {litter.camada || 'Sin nombre'} · {Number(litter.cant || 0)} vacuna
            {Number(litter.cant || 0) === 1 ? '' : 's'}
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-ink/60">{metaParts.join(' · ')}</p>
          {litter.nota && (
            <p className="mt-1 whitespace-pre-wrap text-xs font-semibold text-ink/70">
              {litter.nota}
            </p>
          )}
          {status === 'retirada' && litter.retiro && (
            <p className="mt-1 text-[11px] font-extrabold text-green-forest">
              ✅ Retiradas el {formatDateKey(litter.retiro)}
            </p>
          )}
        </button>
        {showRetireButton && (
          <button
            type="button"
            onClick={() => {
              setRetireLitter(litter);
              setRetireForm({ retiro: todayKey, nota: litter.nota || '' });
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
        Las camadas a las que hay que pedirles las primeras dosis a la intendencia, como en el
        Excel. Podés anotar camadas aunque todavía no estén en Casos.
      </p>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={openCreateLitter} className={ADMIN_PRIMARY_BUTTON}>
          + Camada
        </button>
        <button
          type="button"
          onClick={openLitterMail}
          disabled={selectedPendingLitters.length === 0}
          className={ADMIN_GHOST_BUTTON}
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

      {suggestedGroups.length > 0 && (
        <div className={`${ADMIN_PANEL_CLASS} flex flex-col gap-3`}>
          <strong className="font-display text-base font-extrabold text-ink">
            Cachorros nuevos en Casos que no están en la lista
          </strong>
          {suggestedGroups.map((group) => (
            <div
              key={group.key}
              className="flex flex-col gap-2 rounded-2xl bg-paper p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="min-w-0 text-sm font-semibold text-ink">
                <strong className="font-display text-base">{group.label}</strong> ·{' '}
                {group.items.length} ·{' '}
                <span className="text-xs text-ink/55">
                  {group.items.map((item) => item.animal.name).join(', ')}
                </span>
              </span>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleAddSuggestion(group)}
                  className={ADMIN_SMALL_BUTTON}
                >
                  + Agregar
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleDismissSuggestion(group)}
                  className={ADMIN_SMALL_BUTTON}
                >
                  No hace falta
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <h3 className="mb-2 font-display text-lg font-extrabold text-ink">
          Por pedir: {pendingDoses} vacuna{pendingDoses === 1 ? '' : 's'}{' '}
          <span className="text-sm font-semibold text-ink/55">
            ({pendingLitters.length} camada{pendingLitters.length === 1 ? '' : 's'})
          </span>
        </h3>
        {pendingLitters.length === 0 ? (
          <div className="admin-empty">
            <p className="font-bold">No hay camadas por pedir. 🎉</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pendingLitters.map((litter) => renderLitterRow(litter, true, false))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 font-display text-lg font-extrabold text-ink">
          Pedidas, falta retirar: {requestedDoses} vacuna
          {requestedDoses === 1 ? '' : 's'}{' '}
          <span className="text-sm font-semibold text-ink/55">
            ({requestedLitters.length} camada{requestedLitters.length === 1 ? '' : 's'})
          </span>
        </h3>
        {requestedLitters.length === 0 ? (
          <p className="text-sm font-semibold text-ink/55">Nada pendiente de retirar.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {requestedLitters.map((litter) => renderLitterRow(litter, false, true))}
          </div>
        )}
      </div>

      {retiredLitters.length > 0 && (
        <details className={ADMIN_PANEL_CLASS}>
          <summary className="cursor-pointer font-display text-base font-extrabold text-ink">
            Ya retiradas ({retiredLitters.length})
          </summary>
          <div className="mt-3 flex flex-col gap-2">
            {retiredLitters.map((litter) => renderLitterRow(litter, false, false))}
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
        Sugerir también cachorros de Casos que ya estaban antes
      </label>

      <AdminDialog
        isOpen={litterFormOpen}
        title={editingLitter ? 'Editar camada' : 'Camada para vacunas'}
        onClose={() => setLitterFormOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveLitter(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="vc-litter-name" className={ADMIN_LABEL_CLASS}>
              Nombre de la camada
            </label>
            <input
              id="vc-litter-name"
              type="text"
              required
              maxLength={80}
              value={litterForm.camada}
              onChange={(event) => setLitterForm({ ...litterForm, camada: event.target.value })}
              placeholder="Ej.: Bebés vertedero"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="vc-litter-date" className={ADMIN_LABEL_CLASS}>
                Fecha de ingreso
              </label>
              <input
                id="vc-litter-date"
                type="date"
                required
                value={litterForm.fecha}
                onChange={(event) => setLitterForm({ ...litterForm, fecha: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vc-litter-count" className={ADMIN_LABEL_CLASS}>
                Cantidad de cachorros
              </label>
              <input
                id="vc-litter-count"
                type="number"
                min="1"
                required
                value={litterForm.cant}
                onChange={(event) => setLitterForm({ ...litterForm, cant: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="vc-litter-resp" className={ADMIN_LABEL_CLASS}>
              Responsable
            </label>
            <input
              id="vc-litter-resp"
              type="text"
              list="vc-resp-options"
              value={litterForm.resp}
              onChange={(event) => setLitterForm({ ...litterForm, resp: event.target.value })}
              placeholder="Quién la tiene a cargo"
              className={ADMIN_INPUT_CLASS}
            />
            <datalist id="vc-resp-options">
              {responsableOptions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="vc-litter-requested" className={ADMIN_LABEL_CLASS}>
                Pedidas el
              </label>
              <input
                id="vc-litter-requested"
                type="date"
                value={litterForm.pedido}
                onChange={(event) => setLitterForm({ ...litterForm, pedido: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vc-litter-picked" className={ADMIN_LABEL_CLASS}>
                Retiradas el
              </label>
              <input
                id="vc-litter-picked"
                type="date"
                value={litterForm.retiro}
                onChange={(event) => setLitterForm({ ...litterForm, retiro: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="vc-litter-notes" className={ADMIN_LABEL_CLASS}>
              Notas (quién las levantó, dónde quedaron…)
            </label>
            <textarea
              id="vc-litter-notes"
              rows={2}
              value={litterForm.nota}
              onChange={(event) => setLitterForm({ ...litterForm, nota: event.target.value })}
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            {editingLitter ? (
              <button
                type="button"
                onClick={() => setLitterToDelete(editingLitter)}
                className={ADMIN_GHOST_BUTTON}
              >
                Borrar de la lista
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLitterFormOpen(false)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
                {isSaving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        isOpen={retireLitter !== null}
        title="Vacunas retiradas"
        onClose={() => setRetireLitter(null)}
      >
        {retireLitter && (
          <form onSubmit={(event) => void handleSaveRetire(event)} className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-ink/65">
              {retireLitter.camada} · {Number(retireLitter.cant || 0)} cachorros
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
                onClick={() => setRetireLitter(null)}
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

      <ConfirmDialog
        isOpen={litterToDelete !== null}
        title="Borrar camada"
        message={`¿Seguro que querés borrar “${litterToDelete?.camada || ''}” de la lista?`}
        confirmText={isSaving ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDeleteLitter()}
        onCancel={() => setLitterToDelete(null)}
      />
    </section>
  );
}
