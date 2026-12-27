'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@/firebase';
import AdminDialog from '@/components/AdminDialog';
import Loader from '@/components/Loader';
import UploadImages from '@/elements/UploadImage';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { handleToast } from '@/lib/handleToast';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import { getTodayKeyUY, getWhatsAppUrl } from '@/lib/adminFormat';
import {
  ADMIN_CARD_CLASS,
  ADMIN_DANGER_BUTTON,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SELECT_CLASS,
  ADMIN_SMALL_BUTTON,
  ADMIN_TEXTAREA_CLASS,
} from '@/lib/adminUi';
import type { Animal, AvisoType, Img, JornadaPartType, JornadaType, UserType } from '@/types';
import { logger } from '@/lib/logger';

interface EventsSectionProps {
  initialEventId?: string;
  /** Increments every time the URL requests an event modal, even for the same event. */
  openRequestId?: number;
}

const OPEN_EVENT_EVENT_NAME = 'plam:open-event';

interface EventFormState {
  titulo: string;
  fecha: string;
  desde: string;
  hasta: string;
  lugar: string;
  notas: string;
  flyer?: Img;
}

interface AnimalPartFormState {
  animalId: string;
  nombre: string;
  lleva: string;
  llevaTel: string;
  trae: string;
  traeTel: string;
  nota: string;
}

const EMPTY_EVENT_FORM: EventFormState = {
  titulo: '',
  fecha: getTodayKeyUY(),
  desde: '',
  hasta: '',
  lugar: '',
  notas: '',
};

const EMPTY_ANIMAL_PART: AnimalPartFormState = {
  animalId: '',
  nombre: '',
  lleva: '',
  llevaTel: '',
  trae: '',
  traeTel: '',
  nota: '',
};

const ATTENDANCE_LABELS: Record<string, string> = {
  si: '✅ Voy',
  quizas: '🤔 Tal vez',
  no: '❌ No voy',
};

function formatEventDate(fecha: string): string {
  if (!fecha) return '';
  const date = new Date(`${fecha}T12:00:00`);
  if (Number.isNaN(date.getTime())) return fecha;
  return date.toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' });
}

/**
 * Events / adoption fairs section rendered inside the Agenda page.
 */
export default function EventsSection({
  initialEventId,
  openRequestId = 0,
}: EventsSectionProps): React.ReactElement {
  const { currentUser, checkIsAdmin } = useAuth();
  const isAdmin = checkIsAdmin();
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventDialogOpen, setEventDialogOpen] = useState<boolean>(false);
  const [editingEvent, setEditingEvent] = useState<JornadaType | null>(null);
  const [eventForm, setEventForm] = useState<EventFormState>(EMPTY_EVENT_FORM);
  const [isSavingEvent, setIsSavingEvent] = useState<boolean>(false);
  const [animalDialogOpen, setAnimalDialogOpen] = useState<boolean>(false);
  const [editingAnimalPart, setEditingAnimalPart] = useState<JornadaPartType | null>(null);
  const [animalForm, setAnimalForm] = useState<AnimalPartFormState>(EMPTY_ANIMAL_PART);
  const [isSavingAnimal, setIsSavingAnimal] = useState<boolean>(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState<boolean>(false);
  const [noteText, setNoteText] = useState<string>('');
  const [processingPartId, setProcessingPartId] = useState<string | null>(null);
  const lastHandledOpenRequestRef = useRef<number>(-1);

  const { items: events, loading } = useFirestoreCollection<JornadaType>('jornadas', {
    limitCount: 100,
  });
  const { items: parts } = useFirestoreCollection<JornadaPartType>('jparts', {
    limitCount: 500,
  });
  const { items: animals } = useFirestoreCollection<Animal>('animals', { limitCount: 500 });
  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });

  const todayKey = getTodayKeyUY();
  const myName = currentUser?.name || 'Una integrante';

  const animalNameById = useMemo(() => {
    const map = new Map<string, string>();
    animals.forEach((animal) => map.set(animal.id, animal.name || 'Sin nombre'));
    return map;
  }, [animals]);

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id, user.name || ''));
    return map;
  }, [users]);

  const activeAnimals = useMemo(
    () =>
      animals
        .filter((animal) => !animal.isDeleted)
        .sort((firstAnimal, secondAnimal) =>
          String(firstAnimal.name || '').localeCompare(String(secondAnimal.name || ''))
        ),
    [animals]
  );

  const selectedEvent = selectedEventId
    ? events.find((event) => event.id === selectedEventId) || null
    : null;

  useEffect(() => {
    if (loading || !initialEventId) return;
    if (lastHandledOpenRequestRef.current === openRequestId) return;
    if (!events.some((event) => event.id === initialEventId)) return;
    lastHandledOpenRequestRef.current = openRequestId;
    setSelectedEventId(initialEventId);
  }, [initialEventId, openRequestId, events, loading]);

  useEffect(() => {
    const handleOpenEvent = (domEvent: Event): void => {
      const requestedEventId = (domEvent as CustomEvent<{ eventId?: string }>).detail?.eventId;
      if (requestedEventId) setSelectedEventId(requestedEventId);
    };
    window.addEventListener(OPEN_EVENT_EVENT_NAME, handleOpenEvent);
    return () => {
      window.removeEventListener(OPEN_EVENT_EVENT_NAME, handleOpenEvent);
    };
  }, []);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((event) => event.fecha >= todayKey)
        .sort((firstEvent, secondEvent) =>
          `${firstEvent.fecha}${firstEvent.desde || ''}`.localeCompare(
            `${secondEvent.fecha}${secondEvent.desde || ''}`
          )
        ),
    [events, todayKey]
  );

  const pastEvents = useMemo(
    () =>
      events
        .filter((event) => event.fecha < todayKey)
        .sort((firstEvent, secondEvent) => secondEvent.fecha.localeCompare(firstEvent.fecha))
        .slice(0, 10),
    [events, todayKey]
  );

  const resolvePartName = (part: JornadaPartType): string => {
    if (part.a === currentUser?.id) return currentUser.name;
    return part.aName || userNameByEmail.get(part.a) || 'Una integrante';
  };

  const openCreateEvent = (): void => {
    setEditingEvent(null);
    setEventForm({ ...EMPTY_EVENT_FORM, fecha: todayKey });
    setEventDialogOpen(true);
  };

  const openEditEvent = (event: JornadaType): void => {
    setEditingEvent(event);
    setEventForm({
      titulo: event.titulo || '',
      fecha: event.fecha || todayKey,
      desde: event.desde || '',
      hasta: event.hasta || '',
      lugar: event.lugar || '',
      notas: event.notas || '',
      flyer: event.flyer,
    });
    setEventDialogOpen(true);
  };

  const handleSaveEvent = async (submitEvent: React.FormEvent): Promise<void> => {
    submitEvent.preventDefault();
    if (!currentUser) return;
    const title = eventForm.titulo.trim().slice(0, 80);
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(eventForm.fecha)) {
      handleToast({
        type: 'warning',
        title: 'Faltan datos',
        text: 'Poné el nombre y el día del evento.',
      });
      return;
    }
    setIsSavingEvent(true);
    try {
      const data = {
        titulo: title,
        fecha: eventForm.fecha,
        desde: eventForm.desde,
        hasta: eventForm.hasta,
        lugar: eventForm.lugar.trim(),
        notas: eventForm.notas.trim(),
        flyer: eventForm.flyer,
      };
      if (editingEvent) {
        await postFirestoreData({
          data,
          currentCollection: 'jornadas',
          id: editingEvent.id,
        });
        handleToast({ type: 'success', title: 'Evento actualizado', text: '' });
      } else {
        const eventId = generateId();
        await postFirestoreData({
          data: {
            ...data,
            a: currentUser.id,
            aName: currentUser.name,
            t: Date.now(),
          },
          currentCollection: 'jornadas',
          id: eventId,
        });
        const avisoId = generateId();
        const timeText = eventForm.desde
          ? ` de ${eventForm.desde}${eventForm.hasta ? ` a ${eventForm.hasta}` : ''}`
          : '';
        await postFirestoreData<Omit<AvisoType, 'id'>>({
          data: {
            txt: `🎪 Nuevo evento: ${title} — ${formatEventDate(eventForm.fecha)}${timeText}${eventForm.lugar.trim() ? ` en ${eventForm.lugar.trim()}` : ''}. Entren a Agenda › Eventos y anoten si van y qué animales llevan.`,
            urg: false,
            tipo: 'ev',
            kind: 'ev',
            ref: eventId,
            flyer: eventForm.flyer,
            a: currentUser.id,
            aName: currentUser.name,
            t: Date.now(),
          },
          currentCollection: 'avisos',
          id: avisoId,
        });
        void notifyPlamEvent('aviso', avisoId);
        setSelectedEventId(eventId);
      }
      setEventDialogOpen(false);
      setEditingEvent(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_EVENT_ERROR',
        message: 'Error saving event:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (event: JornadaType): Promise<void> => {
    try {
      const eventParts = parts.filter((part) => part.jor === event.id);
      await Promise.all(
        eventParts.map((part) => deleteFirestoreData({ collection: 'jparts', docId: part.id }))
      );
      const noticesSnapshot = await getDocs(
        query(collection(db, 'avisos'), where('ref', '==', event.id))
      );
      await Promise.all(
        noticesSnapshot.docs.map((documentSnapshot) =>
          deleteDoc(documentSnapshot.ref).catch(() => {})
        )
      );
      await deleteFirestoreData({ collection: 'jornadas', docId: event.id });
      setSelectedEventId(null);
      handleToast({ type: 'success', title: 'Evento borrado', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_EVENT_ERROR',
        message: 'Error deleting event:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo borrar', text: 'Intentá de nuevo.' });
    }
  };

  const handleAttendance = async (
    event: JornadaType,
    answer: 'si' | 'quizas' | 'no'
  ): Promise<void> => {
    if (!currentUser) return;
    const partId = `${event.id}__${currentUser.id}`;
    const existingPart = parts.find((part) => part.id === partId);
    try {
      await postFirestoreData({
        data: {
          jor: event.id,
          tipo: 'persona',
          va: answer,
          nota: existingPart?.nota || '',
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
        },
        currentCollection: 'jparts',
        id: partId,
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'EVENT_ATTENDANCE_ERROR',
        message: 'Error saving attendance:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    }
  };

  const handleSaveOwnNote = async (event: JornadaType): Promise<void> => {
    if (!currentUser) return;
    const partId = `${event.id}__${currentUser.id}`;
    const existingPart = parts.find((part) => part.id === partId);
    try {
      await postFirestoreData({
        data: {
          jor: event.id,
          tipo: 'persona',
          va: existingPart?.va || 'si',
          nota: noteText.trim().slice(0, 120),
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
        },
        currentCollection: 'jparts',
        id: partId,
      });
      setNoteDialogOpen(false);
    } catch (error) {
      logger({
        level: 'error',
        code: 'EVENT_NOTE_ERROR',
        message: 'Error saving note:',
        data: error,
      });
    }
  };

  const openAddAnimalPart = (): void => {
    setEditingAnimalPart(null);
    setAnimalForm({ ...EMPTY_ANIMAL_PART, lleva: myName, trae: myName });
    setAnimalDialogOpen(true);
  };

  const openEditAnimalPart = (part: JornadaPartType): void => {
    setEditingAnimalPart(part);
    setAnimalForm({
      animalId: part.animalId || '',
      nombre: part.nombre || '',
      lleva: part.lleva || '',
      llevaTel: part.llevaTel || '',
      trae: part.trae || '',
      traeTel: part.traeTel || '',
      nota: part.nota || '',
    });
    setAnimalDialogOpen(true);
  };

  const handleSaveAnimalPart = async (
    event: JornadaType,
    submitEvent: React.FormEvent
  ): Promise<void> => {
    submitEvent.preventDefault();
    if (!currentUser) return;
    const selectedAnimal = animalForm.animalId
      ? activeAnimals.find((animal) => animal.id === animalForm.animalId)
      : undefined;
    const animalName = selectedAnimal ? selectedAnimal.name || '' : animalForm.nombre.trim();
    if (!animalForm.animalId && !animalName) {
      handleToast({
        type: 'warning',
        title: 'Falta el animal',
        text: 'Elegí un animal o escribí su nombre.',
      });
      return;
    }
    setIsSavingAnimal(true);
    try {
      const data = {
        jor: event.id,
        tipo: 'animal' as const,
        animalId: animalForm.animalId,
        nombre: animalName.slice(0, 60),
        lleva: animalForm.lleva.trim(),
        llevaTel: animalForm.llevaTel.trim().slice(0, 30),
        trae: animalForm.trae.trim(),
        traeTel: animalForm.traeTel.trim().slice(0, 30),
        nota: animalForm.nota.trim(),
        a: currentUser.id,
        aName: currentUser.name,
        t: Date.now(),
      };
      if (editingAnimalPart) {
        await updateDoc(doc(db, 'jparts', editingAnimalPart.id), data);
      } else {
        const partId = generateId();
        await postFirestoreData({
          data,
          currentCollection: 'jparts',
          id: partId,
        });
        if (!data.lleva || !data.trae) {
          const avisoId = generateId();
          await postFirestoreData<Omit<AvisoType, 'id'>>({
            data: {
              txt: `🚗 ${data.nombre || 'Un animal'} va a ${event.titulo || 'el evento'} (${formatEventDate(event.fecha)}) y falta quién ${!data.lleva && !data.trae ? 'lo lleve y lo traiga' : !data.lleva ? 'lo lleve' : 'lo traiga'}. ¿Alguien puede? Anotate en Agenda › Eventos.`,
              urg: false,
              tipo: 'ev',
              kind: 'ev',
              ref: event.id,
              flyer: event.flyer,
              animalId: data.animalId || '',
              a: currentUser.id,
              aName: currentUser.name,
              t: Date.now(),
            },
            currentCollection: 'avisos',
            id: avisoId,
          });
          void notifyPlamEvent('aviso', avisoId);
        }
      }
      setAnimalDialogOpen(false);
      setEditingAnimalPart(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_EVENT_ANIMAL_ERROR',
        message: 'Error saving event animal:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSavingAnimal(false);
    }
  };

  const handleClaimTransport = async (
    part: JornadaPartType,
    role: 'lleva' | 'trae'
  ): Promise<void> => {
    if (!currentUser) return;
    setProcessingPartId(part.id);
    try {
      await updateDoc(doc(db, 'jparts', part.id), {
        [role]: myName,
        [`${role}A`]: currentUser.id,
      });
      handleToast({ type: 'success', title: '¡Gracias! Quedó anotado', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'EVENT_TRANSPORT_ERROR',
        message: 'Error claiming transport:',
        data: error,
      });
    } finally {
      setProcessingPartId(null);
    }
  };

  const handleRemoveAnimalPart = async (part: JornadaPartType): Promise<void> => {
    try {
      await deleteFirestoreData({ collection: 'jparts', docId: part.id });
    } catch (error) {
      logger({
        level: 'error',
        code: 'REMOVE_EVENT_ANIMAL_ERROR',
        message: 'Error removing event animal:',
        data: error,
      });
    }
  };

  if (loading) return <Loader />;

  const renderEventCard = (event: JornadaType): React.ReactElement => {
    const eventPeople = parts.filter((part) => part.jor === event.id && part.tipo === 'persona');
    const eventAnimals = parts.filter((part) => part.jor === event.id && part.tipo === 'animal');
    const attending = eventPeople.filter((part) => part.va === 'si').length;
    const missingPickup = eventAnimals.filter((part) => !part.lleva).length;
    const missingDropoff = eventAnimals.filter((part) => !part.trae).length;
    const myAnswer = eventPeople.find((part) => part.a === currentUser?.id);
    const isFuture = event.fecha >= todayKey;
    return (
      <button
        key={event.id}
        type="button"
        onClick={() => setSelectedEventId(event.id)}
        className={`${ADMIN_CARD_CLASS} flex w-full gap-3 text-left`}
      >
        {event.flyer?.imgUrl ? (
          <img
            src={event.flyer.imgUrl}
            alt=""
            className="h-20 w-20 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-paper text-3xl">
            🎪
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-extrabold text-ink">
            {event.titulo || 'Evento'}
          </span>
          <span className="block text-xs font-semibold text-ink/55">
            {formatEventDate(event.fecha)}
            {event.desde ? ` · ${event.desde}${event.hasta ? ` a ${event.hasta}` : ''} hs` : ''}
            {event.lugar ? ` · ${event.lugar}` : ''}
          </span>
          <span className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
            <span className="rounded-full bg-paper px-2 py-0.5">🙋 {attending} van</span>
            <span className="rounded-full bg-paper px-2 py-0.5">
              🐾 {eventAnimals.length} animal{eventAnimals.length === 1 ? '' : 'es'}
            </span>
            {isFuture && missingPickup > 0 && (
              <span className="rounded-full bg-signal/15 px-2 py-0.5 text-signal">
                🚗 {missingPickup} sin quién lo lleve
              </span>
            )}
            {isFuture && missingDropoff > 0 && (
              <span className="rounded-full bg-signal/15 px-2 py-0.5 text-signal">
                🏠 {missingDropoff} sin quién lo traiga
              </span>
            )}
            {myAnswer ? (
              <span className="rounded-full bg-green-forest/15 px-2 py-0.5 text-green-forest">
                Vos: {ATTENDANCE_LABELS[myAnswer.va || 'si']}
              </span>
            ) : (
              isFuture && <span className="rounded-full bg-sun/50 px-2 py-0.5">¿Vas? Contanos</span>
            )}
          </span>
        </span>
      </button>
    );
  };

  const eventPeople = selectedEvent
    ? parts.filter((part) => part.jor === selectedEvent.id && part.tipo === 'persona')
    : [];
  const eventAnimals = selectedEvent
    ? parts.filter((part) => part.jor === selectedEvent.id && part.tipo === 'animal')
    : [];
  const myPersonPart = eventPeople.find((part) => part.a === currentUser?.id);
  const isFutureEvent = selectedEvent ? selectedEvent.fecha >= todayKey : false;

  return (
    <section className="flex max-w-5xl flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-ink/65">
          Jornadas de adopción, ferias y eventos: quién va, qué animales van, quién los lleva y
          quién los trae.
        </p>
        <button type="button" onClick={openCreateEvent} className={ADMIN_PRIMARY_BUTTON}>
          + Evento
        </button>
      </div>

      {upcomingEvents.length === 0 && pastEvents.length === 0 ? (
        <div className="admin-empty">
          <p className="font-bold">No hay eventos todavía.</p>
          <p className="text-xs">Cargá el primero con “+ Evento”.</p>
        </div>
      ) : (
        <>
          {upcomingEvents.length > 0 && (
            <div className="flex flex-col gap-3">{upcomingEvents.map(renderEventCard)}</div>
          )}
          {pastEvents.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-extrabold text-ink">Anteriores</h2>
              {pastEvents.map(renderEventCard)}
            </div>
          )}
        </>
      )}

      <AdminDialog
        isOpen={eventDialogOpen}
        title={editingEvent ? 'Editar evento' : 'Nuevo evento'}
        onClose={() => setEventDialogOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveEvent(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="event-title" className={ADMIN_LABEL_CLASS}>
              Nombre del evento
            </label>
            <input
              id="event-title"
              type="text"
              required
              maxLength={80}
              value={eventForm.titulo}
              onChange={(event) => setEventForm({ ...eventForm, titulo: event.target.value })}
              placeholder="Ej.: Jornada de adopción en Atlántico Shopping"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="event-date" className={ADMIN_LABEL_CLASS}>
                Día
              </label>
              <input
                id="event-date"
                type="date"
                required
                value={eventForm.fecha}
                onChange={(event) => setEventForm({ ...eventForm, fecha: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="event-place" className={ADMIN_LABEL_CLASS}>
                Lugar
              </label>
              <input
                id="event-place"
                type="text"
                value={eventForm.lugar}
                onChange={(event) => setEventForm({ ...eventForm, lugar: event.target.value })}
                placeholder="Ej.: Atlántico Shopping"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="event-from" className={ADMIN_LABEL_CLASS}>
                Desde
              </label>
              <input
                id="event-from"
                type="time"
                value={eventForm.desde}
                onChange={(event) => setEventForm({ ...eventForm, desde: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="event-to" className={ADMIN_LABEL_CLASS}>
                Hasta
              </label>
              <input
                id="event-to"
                type="time"
                value={eventForm.hasta}
                onChange={(event) => setEventForm({ ...eventForm, hasta: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="event-notes" className={ADMIN_LABEL_CLASS}>
              Notas
            </label>
            <textarea
              id="event-notes"
              rows={3}
              value={eventForm.notas}
              onChange={(event) => setEventForm({ ...eventForm, notas: event.target.value })}
              placeholder="Qué llevar, contacto del lugar…"
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <div>
            <span className={ADMIN_LABEL_CLASS}>Flyer (opcional)</span>
            {eventForm.flyer?.imgUrl && (
              <div className="mb-2 flex items-center gap-3">
                <img
                  src={eventForm.flyer.imgUrl}
                  alt="Flyer"
                  className="h-20 w-20 rounded-2xl object-cover"
                />
                <button
                  type="button"
                  onClick={() => setEventForm({ ...eventForm, flyer: undefined })}
                  className={ADMIN_SMALL_BUTTON}
                >
                  Quitar
                </button>
              </div>
            )}
            <UploadImages
              onImagesAdd={(images) => {
                if (images[0]) setEventForm((previous) => ({ ...previous, flyer: images[0] }));
              }}
              maxFiles={1}
              currentFolder="others"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setEventDialogOpen(false)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSavingEvent} className={ADMIN_PRIMARY_BUTTON}>
              {isSavingEvent ? 'Guardando…' : editingEvent ? 'Guardar' : 'Crear evento y avisar'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        isOpen={selectedEvent !== null}
        title={selectedEvent ? `🎪 ${selectedEvent.titulo}` : 'Evento'}
        onClose={() => setSelectedEventId(null)}
      >
        {selectedEvent && (
          <div className="flex flex-col gap-4">
            {selectedEvent.flyer?.imgUrl && (
              <img
                src={selectedEvent.flyer.imgUrl}
                alt="Flyer del evento"
                className="max-h-72 w-full rounded-2xl object-contain"
              />
            )}
            <dl className="grid gap-2 sm:grid-cols-2">
              {[
                [
                  'Cuándo',
                  `${formatEventDate(selectedEvent.fecha)}${selectedEvent.desde ? ` · ${selectedEvent.desde}${selectedEvent.hasta ? ` a ${selectedEvent.hasta}` : ''} hs` : ''}`,
                ],
                ['Dónde', selectedEvent.lugar],
                ['Notas', selectedEvent.notas],
              ]
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-paper p-3">
                    <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
                    <dd className="whitespace-pre-wrap break-words text-sm font-semibold text-ink">
                      {value}
                    </dd>
                  </div>
                ))}
            </dl>

            {isFutureEvent && currentUser && (
              <div className="rounded-2xl border-2 border-ink/10 bg-paper p-3">
                <h3 className="font-display text-lg font-extrabold text-ink">¿Vas vos?</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(['si', 'quizas', 'no'] as const).map((answer) => (
                    <button
                      key={answer}
                      type="button"
                      onClick={() => void handleAttendance(selectedEvent, answer)}
                      className={
                        myPersonPart?.va === answer ? ADMIN_PRIMARY_BUTTON : ADMIN_GHOST_BUTTON
                      }
                    >
                      {ATTENDANCE_LABELS[answer]}
                    </button>
                  ))}
                  {myPersonPart && (
                    <button
                      type="button"
                      onClick={() => {
                        setNoteText(myPersonPart.nota || '');
                        setNoteDialogOpen(true);
                      }}
                      className={ADMIN_SMALL_BUTTON}
                    >
                      ✏️ {myPersonPart.nota ? myPersonPart.nota : 'Agregar comentario'}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div>
              <h3 className="mb-2 font-display text-lg font-extrabold text-ink">
                Quiénes van ({eventPeople.filter((part) => part.va === 'si').length})
              </h3>
              {eventPeople.length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">Todavía nadie dijo si va.</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {eventPeople.map((part) => (
                    <li
                      key={part.id}
                      className="rounded-2xl bg-paper px-3 py-2 text-sm font-semibold text-ink"
                    >
                      {ATTENDANCE_LABELS[part.va || 'si']} · {resolvePartName(part)}
                      {part.nota ? ` — ${part.nota}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-extrabold text-ink">
                  Animales que van ({eventAnimals.length})
                </h3>
                {isFutureEvent && (
                  <button type="button" onClick={openAddAnimalPart} className={ADMIN_SMALL_BUTTON}>
                    + Anotar un animal
                  </button>
                )}
              </div>
              {eventAnimals.length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">
                  Todavía no hay animales anotados.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {eventAnimals.map((part) => {
                    const linkedAnimal = part.animalId
                      ? animalNameById.get(part.animalId)
                      : undefined;
                    const animalName = linkedAnimal || part.nombre || 'Sin nombre';
                    const pickUpMessage = `¡Hola! Te escribo de PLAM (Por Los Animales Maldonado) por ${animalName}: para llevarlo a ${selectedEvent.titulo}, ${formatEventDate(selectedEvent.fecha)}${selectedEvent.lugar ? `, ${selectedEvent.lugar}` : ''}. ¿Te queda bien?`;
                    const dropOffMessage = `¡Hola! Te escribo de PLAM (Por Los Animales Maldonado) por ${animalName}: para traerlo de vuelta de ${selectedEvent.titulo}, ${formatEventDate(selectedEvent.fecha)}${selectedEvent.lugar ? `, ${selectedEvent.lugar}` : ''}. ¿Te queda bien?`;
                    const pickUpUrl = getWhatsAppUrl(part.llevaTel, pickUpMessage);
                    const dropOffUrl = getWhatsAppUrl(part.traeTel, dropOffMessage);
                    return (
                      <article key={part.id} className={`${ADMIN_CARD_CLASS} flex flex-col gap-2`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="font-display text-base text-ink">{animalName}</strong>
                          {part.animalId && (
                            <Link
                              href={`/plam-admin/animales/${part.animalId}`}
                              prefetch={false}
                              className="text-xs font-extrabold text-green-forest underline-offset-2 hover:underline"
                            >
                              ficha
                            </Link>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-ink/70">
                          🚗 Lo lleva:{' '}
                          {part.lleva ? (
                            <>
                              <strong>{part.lleva}</strong>
                              {pickUpUrl && (
                                <a
                                  href={pickUpUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-1 text-green-forest underline"
                                >
                                  WhatsApp {part.llevaTel}
                                </a>
                              )}
                            </>
                          ) : (
                            <span className="font-extrabold text-signal">Falta quién lo lleve</span>
                          )}
                          <br />
                          🏠 Lo trae:{' '}
                          {part.trae ? (
                            <>
                              <strong>{part.trae}</strong>
                              {dropOffUrl && (
                                <a
                                  href={dropOffUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-1 text-green-forest underline"
                                >
                                  WhatsApp {part.traeTel}
                                </a>
                              )}
                            </>
                          ) : (
                            <span className="font-extrabold text-signal">
                              Falta quién lo traiga
                            </span>
                          )}
                        </p>
                        {part.nota && (
                          <p className="whitespace-pre-wrap text-xs font-semibold text-ink/60">
                            {part.nota}
                          </p>
                        )}
                        {isFutureEvent && (
                          <div className="flex flex-wrap gap-1.5">
                            {!part.lleva && (
                              <button
                                type="button"
                                disabled={processingPartId === part.id}
                                onClick={() => void handleClaimTransport(part, 'lleva')}
                                className={ADMIN_SMALL_BUTTON}
                              >
                                🚗 Yo lo llevo
                              </button>
                            )}
                            {!part.trae && (
                              <button
                                type="button"
                                disabled={processingPartId === part.id}
                                onClick={() => void handleClaimTransport(part, 'trae')}
                                className={ADMIN_SMALL_BUTTON}
                              >
                                🏠 Yo lo traigo
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditAnimalPart(part)}
                              className={ADMIN_SMALL_BUTTON}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemoveAnimalPart(part)}
                              className={ADMIN_SMALL_BUTTON}
                            >
                              Quitar
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t-2 border-ink/10 pt-3">
              <button
                type="button"
                onClick={() => openEditEvent(selectedEvent)}
                className={ADMIN_GHOST_BUTTON}
              >
                Editar evento
              </button>
              {(selectedEvent.a === currentUser?.id || isAdmin) && (
                <button
                  type="button"
                  onClick={() => void handleDeleteEvent(selectedEvent)}
                  className={ADMIN_DANGER_BUTTON}
                >
                  Borrar evento
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={animalDialogOpen}
        title={editingAnimalPart ? 'Editar animal' : 'Anotar un animal'}
        onClose={() => setAnimalDialogOpen(false)}
      >
        {selectedEvent && (
          <form
            onSubmit={(event) => void handleSaveAnimalPart(selectedEvent, event)}
            className="flex flex-col gap-4"
          >
            <p className="text-sm font-semibold text-ink/65">
              {selectedEvent.titulo} · {formatEventDate(selectedEvent.fecha)}
            </p>
            <div>
              <label htmlFor="event-animal" className={ADMIN_LABEL_CLASS}>
                ¿Qué animal?
              </label>
              <select
                id="event-animal"
                value={animalForm.animalId}
                onChange={(event) => setAnimalForm({ ...animalForm, animalId: event.target.value })}
                className={ADMIN_SELECT_CLASS}
              >
                <option value="">Otro (escribí el nombre abajo)</option>
                {activeAnimals.map((animal) => (
                  <option key={animal.id} value={animal.id}>
                    {animal.name || 'Sin nombre'} ({animal.id})
                  </option>
                ))}
              </select>
            </div>
            {!animalForm.animalId && (
              <div>
                <label htmlFor="event-animal-name" className={ADMIN_LABEL_CLASS}>
                  Nombre (si no está en la lista)
                </label>
                <input
                  id="event-animal-name"
                  type="text"
                  value={animalForm.nombre}
                  onChange={(event) => setAnimalForm({ ...animalForm, nombre: event.target.value })}
                  placeholder="Ej.: la mamá de Nox"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="event-pickup" className={ADMIN_LABEL_CLASS}>
                  ¿Quién lo lleva?
                </label>
                <input
                  id="event-pickup"
                  type="text"
                  value={animalForm.lleva}
                  onChange={(event) => setAnimalForm({ ...animalForm, lleva: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="event-pickup-phone" className={ADMIN_LABEL_CLASS}>
                  Cel de quien lo lleva
                </label>
                <input
                  id="event-pickup-phone"
                  type="tel"
                  value={animalForm.llevaTel}
                  onChange={(event) =>
                    setAnimalForm({ ...animalForm, llevaTel: event.target.value })
                  }
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="event-dropoff" className={ADMIN_LABEL_CLASS}>
                  ¿Quién lo trae de vuelta?
                </label>
                <input
                  id="event-dropoff"
                  type="text"
                  value={animalForm.trae}
                  onChange={(event) => setAnimalForm({ ...animalForm, trae: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="event-dropoff-phone" className={ADMIN_LABEL_CLASS}>
                  Cel de quien lo trae
                </label>
                <input
                  id="event-dropoff-phone"
                  type="tel"
                  value={animalForm.traeTel}
                  onChange={(event) =>
                    setAnimalForm({ ...animalForm, traeTel: event.target.value })
                  }
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label htmlFor="event-animal-note" className={ADMIN_LABEL_CLASS}>
                Notas
              </label>
              <textarea
                id="event-animal-note"
                rows={2}
                value={animalForm.nota}
                onChange={(event) => setAnimalForm({ ...animalForm, nota: event.target.value })}
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnimalDialogOpen(false)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button type="submit" disabled={isSavingAnimal} className={ADMIN_PRIMARY_BUTTON}>
                {isSavingAnimal ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={noteDialogOpen}
        title="Tu comentario"
        onClose={() => setNoteDialogOpen(false)}
      >
        {selectedEvent && (
          <div className="flex flex-col gap-3">
            <input
              type="text"
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              maxLength={120}
              placeholder="Ej.: llego 17:30, me voy a las 19"
              className={ADMIN_INPUT_CLASS}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteDialogOpen(false)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveOwnNote(selectedEvent)}
                className={ADMIN_PRIMARY_BUTTON}
              >
                Guardar
              </button>
            </div>
          </div>
        )}
      </AdminDialog>
    </section>
  );
}
