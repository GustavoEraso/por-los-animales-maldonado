'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { doc, runTransaction, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { handleToast } from '@/lib/handleToast';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import { logger } from '@/lib/logger';
import { formatDateKey } from '@/lib/adminFormat';
import {
  AGENDA_SLOTS,
  addDaysToDateKey,
  getAgendaNow,
  getDayChipLabel,
  getLongDateLabel,
  getTurnoDisplayState,
  getTurnoId,
  isSlotPast,
  parseTimeToMinutes,
} from '@/lib/agendaTime';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CHIP_CLASS,
  ADMIN_DANGER_BUTTON,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SECONDARY_BUTTON,
  ADMIN_SELECT_CLASS,
  ADMIN_SMALL_BUTTON,
  ADMIN_TEXTAREA_CLASS,
} from '@/lib/adminUi';
import type { Animal, AvisoType, TurnoType } from '@/types';

interface TurnoFormState {
  mode: 'reserve' | 'urgent';
  fecha: string;
  hora: string;
}

/**
 * Publication agenda page: reserve slots, mark published/not published,
 * release slots and create urgent publications.
 */
export default function AgendaPage(): React.ReactElement {
  const { currentUser } = useAuth();
  const [now, setNow] = useState(() => getAgendaNow());
  const [selectedDay, setSelectedDay] = useState<string>(() =>
    addDaysToDateKey(getAgendaNow().fecha, 1)
  );
  const [turnoForm, setTurnoForm] = useState<TurnoFormState | null>(null);
  const [formAnimalId, setFormAnimalId] = useState<string>('');
  const [formText, setFormText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [turnoToRelease, setTurnoToRelease] = useState<TurnoType | null>(null);
  const [isReleasing, setIsReleasing] = useState<boolean>(false);
  const [reminderTurno, setReminderTurno] = useState<TurnoType | null>(null);
  const [processingTurnoId, setProcessingTurnoId] = useState<string | null>(null);
  const processedLinkRef = useRef<boolean>(false);

  const todayKey = now.fecha;
  const fromDateKey = useMemo(() => addDaysToDateKey(todayKey, -90), [todayKey]);

  const { items: turnos, loading: loadingTurnos } = useFirestoreCollection<TurnoType>('turnos', {
    filters: [{ field: 'fecha', operator: '>=', value: fromDateKey }],
    orderByField: 'fecha',
    orderDirection: 'asc',
    limitCount: 500,
  });

  const { items: animals } = useFirestoreCollection<Animal>('animals', { limitCount: 500 });

  const activeAnimals = useMemo(
    () =>
      animals
        .filter((animal) => !animal.isDeleted)
        .sort((firstAnimal, secondAnimal) =>
          String(firstAnimal.name || '').localeCompare(String(secondAnimal.name || ''))
        ),
    [animals]
  );

  const animalNameById = useMemo(() => {
    const map = new Map<string, string>();
    animals.forEach((animal) => map.set(animal.id, animal.name || 'Sin nombre'));
    return map;
  }, [animals]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(getAgendaNow());
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (selectedDay === 'hist' || !selectedDay) return;
    if (selectedDay < todayKey) {
      setSelectedDay(addDaysToDateKey(todayKey, 1));
    }
  }, [selectedDay, todayKey]);

  useEffect(() => {
    if (!currentUser) return;
    const todayTurnos = turnos.filter(
      (turno) => turno.fecha === todayKey && turno.a === currentUser.id
    );
    let candidate: TurnoType | null = null;
    for (const turno of todayTurnos) {
      if (turno.estado !== 'reservado') continue;
      const difference = parseTimeToMinutes(turno.hora) - now.minutes;
      if (difference < -10 || difference > 30) continue;
      try {
        if (window.localStorage.getItem(`plam-rem-${turno.id}`) === '1') continue;
      } catch {
        // Ignore storage errors (private browsing).
      }
      candidate = turno;
      break;
    }
    setReminderTurno(candidate);
  }, [turnos, currentUser, todayKey, now.minutes]);

  useEffect(() => {
    if (processedLinkRef.current || loadingTurnos) return;
    const searchParams = new URLSearchParams(window.location.search);
    const tomarId = searchParams.get('tomar');
    const liberarId = searchParams.get('liberar');
    if (!tomarId && !liberarId) return;
    processedLinkRef.current = true;

    if (tomarId) {
      const [fechaKey, timePart] = tomarId.split('_');
      if (fechaKey && timePart) {
        const hora = `${timePart.slice(0, 2)}:${timePart.slice(2)}`;
        setSelectedDay(fechaKey);
        const existingTurno = turnos.find((turno) => turno.id === tomarId);
        if (existingTurno) {
          handleToast({
            type: 'info',
            title: 'Ese horario ya está reservado',
            text: 'Otra integrante lo tomó antes.',
          });
        } else {
          setTurnoForm({ mode: 'reserve', fecha: fechaKey, hora });
        }
      }
    } else if (liberarId) {
      const existingTurno = turnos.find((turno) => turno.id === liberarId);
      if (existingTurno) {
        setSelectedDay(existingTurno.fecha);
        setTurnoToRelease(existingTurno);
      } else {
        handleToast({
          type: 'info',
          title: 'Ese turno ya no está reservado',
          text: 'No hace falta liberarlo.',
        });
      }
    }
  }, [loadingTurnos, turnos]);

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, offset) => ({
        dateKey: addDaysToDateKey(todayKey, offset),
        offset,
      })),
    [todayKey]
  );

  const pastTurnos = useMemo(
    () => turnos.filter((turno) => turno.fecha < todayKey),
    [turnos, todayKey]
  );

  const selectedDayTurnos = useMemo(
    () => turnos.filter((turno) => turno.fecha === selectedDay),
    [turnos, selectedDay]
  );

  const dayHours = useMemo(() => {
    const extraHours = selectedDayTurnos.map((turno) => turno.hora);
    return [...new Set([...AGENDA_SLOTS, ...extraHours])].sort(
      (firstHour, secondHour) => parseTimeToMinutes(firstHour) - parseTimeToMinutes(secondHour)
    );
  }, [selectedDayTurnos]);

  const historyGroups = useMemo(() => {
    const grouped = new Map<string, TurnoType[]>();
    pastTurnos.forEach((turno) => {
      const list = grouped.get(turno.fecha) || [];
      list.push(turno);
      grouped.set(turno.fecha, list);
    });
    return [...grouped.entries()]
      .sort(([firstDate], [secondDate]) => secondDate.localeCompare(firstDate))
      .map(([fecha, list]) => ({
        fecha,
        turnos: list.sort(
          (firstTurno, secondTurno) =>
            parseTimeToMinutes(firstTurno.hora) - parseTimeToMinutes(secondTurno.hora)
        ),
      }));
  }, [pastTurnos]);

  const openReserveDialog = (hora: string): void => {
    setFormAnimalId('');
    setFormText('');
    setTurnoForm({ mode: 'reserve', fecha: selectedDay, hora });
  };

  const openUrgentDialog = (): void => {
    setFormAnimalId('');
    setFormText('');
    setTurnoForm({
      mode: 'urgent',
      fecha: selectedDay === 'hist' || selectedDay < todayKey ? todayKey : selectedDay,
      hora: now.hora,
    });
  };

  const handleCreateTurno = async (): Promise<void> => {
    if (!turnoForm || !currentUser) return;
    const { fecha, hora, mode } = turnoForm;
    if (!fecha || !/^\d{2}:\d{2}$/.test(hora)) {
      handleToast({ type: 'warning', title: 'Falta el horario', text: 'Elegí día y hora.' });
      return;
    }
    if (!formAnimalId && !formText.trim()) {
      handleToast({
        type: 'warning',
        title: 'Falta el detalle',
        text: 'Elegí un animal o contá qué vas a publicar.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const turnoId = getTurnoId(fecha, hora);
      const turnoRef = doc(db, 'turnos', turnoId);
      const isUrgent = mode === 'urgent';
      const created = await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(turnoRef);
        if (existing.exists()) return false;
        transaction.set(turnoRef, {
          fecha,
          hora,
          animalId: formAnimalId,
          txt: formText.trim().slice(0, 500),
          urg: isUrgent,
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
          estado: 'reservado',
        });
        return true;
      });

      if (!created) {
        handleToast({
          type: 'error',
          title: 'Ese horario ya está reservado',
          text: 'Probá con otro horario.',
        });
        return;
      }

      if (isUrgent) {
        const animalName = formAnimalId ? animalNameById.get(formAnimalId) : '';
        const closeTurnos = turnos.filter((turno) => {
          if (turno.fecha !== fecha || turno.hora === hora) return false;
          return Math.abs(parseTimeToMinutes(turno.hora) - parseTimeToMinutes(hora)) < 90;
        });
        const nearbyText = closeTurnos.length
          ? `\nOjo, queda cerca de: ${closeTurnos
              .map((turno) => `${turno.hora} (${turno.aName || turno.a})`)
              .join(', ')}. ¿Pueden correr su horario?`
          : '';
        const urgentText = `🚨 Publicación urgente ${fecha === todayKey ? 'hoy' : formatDateKey(fecha)} a las ${hora}: ${animalName}${animalName && formText.trim() ? ' — ' : ''}${formText.trim()}${nearbyText}`;
        const avisoId = generateId();
        await postFirestoreData<Omit<AvisoType, 'id'>>({
          data: {
            txt: urgentText,
            urg: true,
            tipo: 'urgentes',
            animalId: formAnimalId || '',
            a: currentUser.id,
            aName: currentUser.name,
            t: Date.now(),
          },
          currentCollection: 'avisos',
          id: avisoId,
        });
        void notifyPlamEvent('aviso', avisoId);
        setSelectedDay(fecha);
        handleToast({
          type: 'success',
          title: 'Urgente cargado',
          text: 'Se avisó al equipo.',
        });
      } else {
        handleToast({
          type: 'success',
          title: 'Horario reservado',
          text: `${formatDateKey(fecha)} a las ${hora}`,
        });
      }
      setTurnoForm(null);
      setFormAnimalId('');
      setFormText('');
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_TURNO_ERROR',
        message: 'Error creating slot:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateTurnoEstado = async (
    turno: TurnoType,
    estado: 'publicado' | 'nopub'
  ): Promise<void> => {
    if (!currentUser) return;
    setProcessingTurnoId(turno.id);
    try {
      const payload =
        estado === 'nopub'
          ? { estado: 'nopub', nT: Date.now(), nA: currentUser.id }
          : { estado: 'publicado', pt: Date.now() };
      await updateDoc(doc(db, 'turnos', turno.id), payload);
      handleToast({
        type: 'success',
        title: estado === 'nopub' ? 'Anotado: no se publicó' : 'Marcado como publicado',
        text: '',
        simple: true,
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'UPDATE_TURNO_ERROR',
        message: 'Error updating slot:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setProcessingTurnoId(null);
    }
  };

  const handleReleaseTurno = async (): Promise<void> => {
    if (!turnoToRelease || !currentUser) return;
    setIsReleasing(true);
    const turno = turnoToRelease;
    try {
      await deleteFirestoreData({ collection: 'turnos', docId: turno.id });
      const dateLabel = turno.fecha === todayKey ? 'hoy' : formatDateKey(turno.fecha);
      try {
        const avisoId = generateId();
        await postFirestoreData<Omit<AvisoType, 'id'>>({
          data: {
            txt: `🔓 Se liberó el horario de las ${turno.hora} de ${dateLabel}. ¿Alguien lo quiere tomar?`,
            urg: false,
            tipo: 'liberado',
            animalId: '',
            a: currentUser.id,
            aName: currentUser.name,
            t: Date.now(),
            turnoId: turno.id,
            fecha: turno.fecha,
            hora: turno.hora,
          },
          currentCollection: 'avisos',
          id: avisoId,
        });
        void notifyPlamEvent('aviso', avisoId);
      } catch (noticeError) {
        logger({
          level: 'warn',
          code: 'RELEASE_NOTICE_ERROR',
          message: 'Slot released but notice could not be created:',
          data: noticeError,
        });
      }
      handleToast({
        type: 'success',
        title: 'Horario liberado',
        text: 'Se avisó al equipo.',
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'RELEASE_TURNO_ERROR',
        message: 'Error releasing slot:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo liberar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsReleasing(false);
      setTurnoToRelease(null);
    }
  };

  const handleReminderDismiss = (turno: TurnoType): void => {
    try {
      window.localStorage.setItem(`plam-rem-${turno.id}`, '1');
    } catch {
      // Ignore storage errors.
    }
    setReminderTurno(null);
  };

  const handleReminderRelease = async (turno: TurnoType): Promise<void> => {
    try {
      window.localStorage.setItem(`plam-rem-${turno.id}`, '1');
    } catch {
      // Ignore storage errors.
    }
    setReminderTurno(null);
    setTurnoToRelease(turno);
  };

  const renderSlotActions = (turno: TurnoType, isPastSlot: boolean): React.ReactNode => {
    const displayState = getTurnoDisplayState(turno, now);
    const isBusy = processingTurnoId === turno.id;
    const buttons: React.ReactNode[] = [];

    if (displayState === 'pending' && !isPastSlot) {
      buttons.push(
        <button
          key="publish"
          type="button"
          disabled={isBusy}
          onClick={() => void updateTurnoEstado(turno, 'publicado')}
          className={ADMIN_SMALL_BUTTON}
        >
          Ya publiqué
        </button>,
        <button
          key="release"
          type="button"
          disabled={isBusy}
          onClick={() => setTurnoToRelease(turno)}
          className={ADMIN_SMALL_BUTTON}
        >
          Liberar
        </button>
      );
    }

    if (isPastSlot && displayState !== 'nopub' && turno.estado !== 'publicado') {
      buttons.push(
        <button
          key="nopub"
          type="button"
          disabled={isBusy}
          onClick={() => void updateTurnoEstado(turno, 'nopub')}
          className={ADMIN_SMALL_BUTTON}
        >
          No lo publiqué
        </button>
      );
    }

    if (isPastSlot && displayState === 'nopub') {
      buttons.push(
        <button
          key="sipub"
          type="button"
          disabled={isBusy}
          onClick={() => void updateTurnoEstado(turno, 'publicado')}
          className={ADMIN_SMALL_BUTTON}
        >
          Sí se publicó
        </button>
      );
    }

    return buttons.length ? <div className="flex flex-wrap gap-2">{buttons}</div> : null;
  };

  const renderTurnoCard = (
    turno: TurnoType,
    isPastSlot: boolean,
    showDay = false
  ): React.ReactNode => {
    const displayState = getTurnoDisplayState(turno, now);
    const turnoAnimalName = turno.animalId ? animalNameById.get(turno.animalId) : '';
    return (
      <article
        key={turno.id}
        className={`${ADMIN_CARD_CLASS} flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between ${
          turno.urg ? 'border-l-4 border-l-signal' : ''
        }`}
      >
        <div className="flex min-w-0 gap-3">
          <span className="shrink-0 font-display text-lg font-extrabold text-green-forest">
            {showDay ? `${formatDateKey(turno.fecha)} · ` : ''}
            {turno.hora}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-ink">
              <span>{turno.aName || turno.a}</span>
              {displayState === 'published' && (
                <span className="rounded-full bg-green-forest px-2 py-0.5 text-[11px] font-extrabold text-paper-light">
                  Publicado
                </span>
              )}
              {displayState === 'nopub' && (
                <span className="rounded-full bg-signal px-2 py-0.5 text-[11px] font-extrabold text-paper-light">
                  No se publicó
                </span>
              )}
              {turno.urg && (
                <span className="rounded-full bg-signal/15 px-2 py-0.5 text-[11px] font-extrabold text-signal">
                  Urgente
                </span>
              )}
            </div>
            {(turno.animalId || turno.txt) && (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink/65">
                {turno.animalId && (
                  <Link
                    href={`/plam-admin/animales/${turno.animalId}`}
                    prefetch={false}
                    className="rounded-full bg-paper px-2 py-0.5 font-extrabold text-green-forest hover:bg-sun"
                  >
                    🐾 {turnoAnimalName || 'Ver animal'}
                  </Link>
                )}
                {turno.txt && <span className="break-words">{turno.txt}</span>}
              </p>
            )}
          </div>
        </div>
        {renderSlotActions(turno, isPastSlot)}
      </article>
    );
  };

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="admin-eyebrow">Publicaciones</p>
            <h1 className="admin-title mt-2">Agenda</h1>
            <p className="admin-subtitle">
              Reservá horarios para publicar y avisá al equipo cuando liberás uno.
            </p>
          </div>
          <button type="button" onClick={openUrgentDialog} className={ADMIN_DANGER_BUTTON}>
            + Urgente
          </button>
        </header>

        {reminderTurno && (
          <section className="sticky top-2 z-30 max-w-3xl rounded-sticker border-2 border-ink bg-sun p-4 shadow-sticker">
            <p className="text-sm font-extrabold text-ink">
              🔔{' '}
              {(() => {
                const difference = parseTimeToMinutes(reminderTurno.hora) - now.minutes;
                return difference > 0 ? `En ${difference} min` : 'Ahora';
              })()}{' '}
              te toca publicar
              {reminderTurno.animalId
                ? ` a ${animalNameById.get(reminderTurno.animalId) || 'un animal'}`
                : ''}{' '}
              ({reminderTurno.hora}). ¿Llegás?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleReminderDismiss(reminderTurno)}
                className={ADMIN_PRIMARY_BUTTON}
              >
                Voy a llegar
              </button>
              <button
                type="button"
                onClick={() => void handleReminderRelease(reminderTurno)}
                className={ADMIN_GHOST_BUTTON}
              >
                Liberar horario
              </button>
            </div>
          </section>
        )}

        <div className="flex max-w-5xl flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedDay('hist')}
            aria-pressed={selectedDay === 'hist'}
            className={`${ADMIN_CHIP_CLASS} ${
              selectedDay === 'hist'
                ? 'border-green-forest bg-green-forest text-paper-light'
                : 'border-ink/15 bg-paper-light text-ink'
            }`}
          >
            🕘 Anteriores <span>{pastTurnos.length}</span>
          </button>
          {days.map(({ dateKey, offset }) => {
            const count = turnos.filter((turno) => turno.fecha === dateKey).length;
            const isSelected = selectedDay === dateKey;
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => setSelectedDay(dateKey)}
                aria-pressed={isSelected}
                className={`${ADMIN_CHIP_CLASS} ${
                  isSelected
                    ? 'border-green-forest bg-green-forest text-paper-light'
                    : 'border-ink/15 bg-paper-light text-ink'
                }`}
              >
                {getDayChipLabel(dateKey, offset)}
                <span className="opacity-70">
                  {count}/{AGENDA_SLOTS.length}
                </span>
              </button>
            );
          })}
        </div>

        {loadingTurnos ? (
          <Loader />
        ) : selectedDay === 'hist' ? (
          <section className="flex max-w-5xl flex-col gap-5">
            {historyGroups.length === 0 ? (
              <div className="admin-empty">
                <p className="font-bold">Todavía no hay publicaciones anteriores.</p>
                <p className="text-xs">Acá vas a ver todo lo que se fue publicando, día por día.</p>
              </div>
            ) : (
              historyGroups.map((group) => (
                <div key={group.fecha} className="flex flex-col gap-2">
                  <h2 className="font-display text-lg font-extrabold text-ink">
                    {getLongDateLabel(group.fecha)}
                  </h2>
                  {group.turnos.map((turno) => renderTurnoCard(turno, true, true))}
                </div>
              ))
            )}
          </section>
        ) : (
          <section className="flex max-w-5xl flex-col gap-2">
            {dayHours.map((hora) => {
              const turno = selectedDayTurnos.find((item) => item.hora === hora);
              const isPastSlot = isSlotPast(selectedDay, hora, now);
              if (!turno) {
                return (
                  <div
                    key={hora}
                    className={`${ADMIN_CARD_CLASS} flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${
                      isPastSlot ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-display text-lg font-extrabold text-ink/60">
                        {hora}
                      </span>
                      <span className="text-sm font-semibold text-ink/45">Libre</span>
                    </div>
                    {!isPastSlot && (
                      <button
                        type="button"
                        onClick={() => openReserveDialog(hora)}
                        className={ADMIN_GHOST_BUTTON}
                      >
                        Reservar
                      </button>
                    )}
                  </div>
                );
              }
              return renderTurnoCard(turno, isPastSlot);
            })}
          </section>
        )}
      </main>

      <AdminDialog
        isOpen={turnoForm !== null}
        title={
          turnoForm?.mode === 'urgent' ? 'Publicación urgente' : `Reservar ${turnoForm?.hora || ''}`
        }
        onClose={() => setTurnoForm(null)}
      >
        {turnoForm && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleCreateTurno();
            }}
            className="flex flex-col gap-4"
          >
            <p className="text-sm font-semibold text-ink/65">
              {turnoForm.mode === 'urgent'
                ? 'Se avisa a todas con un aviso urgente.'
                : `${getLongDateLabel(turnoForm.fecha)} · ${turnoForm.hora}`}
            </p>

            {turnoForm.mode === 'urgent' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="urgent-date" className={ADMIN_LABEL_CLASS}>
                    Día
                  </label>
                  <input
                    id="urgent-date"
                    type="date"
                    value={turnoForm.fecha}
                    min={todayKey}
                    onChange={(event) => setTurnoForm({ ...turnoForm, fecha: event.target.value })}
                    required
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="urgent-time" className={ADMIN_LABEL_CLASS}>
                    Hora
                  </label>
                  <input
                    id="urgent-time"
                    type="time"
                    value={turnoForm.hora}
                    onChange={(event) => setTurnoForm({ ...turnoForm, hora: event.target.value })}
                    required
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="turno-animal" className={ADMIN_LABEL_CLASS}>
                ¿Qué animal vas a publicar?
              </label>
              <select
                id="turno-animal"
                value={formAnimalId}
                onChange={(event) => setFormAnimalId(event.target.value)}
                className={ADMIN_SELECT_CLASS}
              >
                <option value="">Otra publicación (la detallo abajo)</option>
                {activeAnimals.map((animal) => (
                  <option key={animal.id} value={animal.id}>
                    {animal.name || 'Sin nombre'} ({animal.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="turno-text" className={ADMIN_LABEL_CLASS}>
                Detalle
              </label>
              <textarea
                id="turno-text"
                value={formText}
                onChange={(event) => setFormText(event.target.value)}
                rows={3}
                placeholder="Ej.: pedido de tránsito, colecta, evento…"
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setTurnoForm(null)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={
                  turnoForm.mode === 'urgent' ? ADMIN_DANGER_BUTTON : ADMIN_SECONDARY_BUTTON
                }
              >
                {isSubmitting
                  ? 'Guardando…'
                  : turnoForm.mode === 'urgent'
                    ? 'Cargar urgente y avisar'
                    : 'Reservar horario'}
              </button>
            </div>
          </form>
        )}
      </AdminDialog>

      <ConfirmDialog
        isOpen={turnoToRelease !== null}
        title="Liberar horario"
        message={
          turnoToRelease
            ? `¿Liberar el horario de las ${turnoToRelease.hora} del ${formatDateKey(turnoToRelease.fecha)}? Se avisará al equipo para que otra persona lo pueda tomar.`
            : ''
        }
        confirmText={isReleasing ? 'Liberando…' : 'Sí, liberar'}
        cancelText="No, conservarlo"
        variant="danger"
        onConfirm={() => void handleReleaseTurno()}
        onCancel={() => setTurnoToRelease(null)}
      />
    </ProtectedRoute>
  );
}
