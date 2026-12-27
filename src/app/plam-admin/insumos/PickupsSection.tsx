'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '@/firebase';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { handleToast } from '@/lib/handleToast';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import {
  formatDateKey,
  formatRelativeTime,
  getTodayKeyUY,
  getWhatsAppUrl,
} from '@/lib/adminFormat';
import {
  ADMIN_CARD_CLASS,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SELECT_CLASS,
  ADMIN_SMALL_BUTTON,
  ADMIN_TEXTAREA_CLASS,
} from '@/lib/adminUi';
import type { Animal, AvisoType, LevantarType, UserType } from '@/types';
import { logger } from '@/lib/logger';

interface PickupFormState {
  que: string;
  donde: string;
  contacto: string;
  tel: string;
  llevar: string;
  animalId: string;
  fecha: string;
  nota: string;
  urg: boolean;
  loLevantoYo: boolean;
}

const EMPTY_PICKUP_FORM: PickupFormState = {
  que: '',
  donde: '',
  contacto: '',
  tel: '',
  llevar: '',
  animalId: '',
  fecha: '',
  nota: '',
  urg: false,
  loLevantoYo: false,
};

/**
 * "Para levantar" pickups section inside Insumos.
 */
export default function PickupsSection(): React.ReactElement {
  const { currentUser, checkIsAdmin } = useAuth();
  const isAdmin = checkIsAdmin();
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingPickup, setEditingPickup] = useState<LevantarType | null>(null);
  const [formState, setFormState] = useState<PickupFormState>(EMPTY_PICKUP_FORM);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [pickupToDelete, setPickupToDelete] = useState<LevantarType | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const { items: pickups } = useFirestoreCollection<LevantarType>('levantar', {
    limitCount: 200,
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

  const pendingPickups = useMemo(
    () =>
      pickups
        .filter((pickup) => pickup.estado !== 'hecho')
        .sort(
          (firstPickup, secondPickup) =>
            Number(Boolean(secondPickup.urg)) - Number(Boolean(firstPickup.urg)) ||
            Number(Boolean(firstPickup.toma)) - Number(Boolean(secondPickup.toma)) ||
            String(firstPickup.fecha || '9').localeCompare(String(secondPickup.fecha || '9')) ||
            (firstPickup.t || 0) - (secondPickup.t || 0)
        ),
    [pickups]
  );

  const donePickups = useMemo(
    () =>
      pickups
        .filter((pickup) => pickup.estado === 'hecho')
        .sort((firstPickup, secondPickup) => (secondPickup.hT || 0) - (firstPickup.hT || 0))
        .slice(0, 15),
    [pickups]
  );

  const postPickupNotice = async (
    pickup: LevantarType,
    text: string,
    referenceId: string
  ): Promise<void> => {
    if (!currentUser) return;
    try {
      const avisoId = generateId();
      await postFirestoreData<Omit<AvisoType, 'id'>>({
        data: {
          txt: text,
          urg: false,
          tipo: 'lev',
          kind: 'lev',
          ref: referenceId,
          animalId: pickup.animalId || '',
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
        },
        currentCollection: 'avisos',
        id: avisoId,
      });
      void notifyPlamEvent('aviso', avisoId);
    } catch (error) {
      logger({
        level: 'warn',
        code: 'PICKUP_NOTICE_ERROR',
        message: 'Pickup saved but chat notice failed:',
        data: error,
      });
    }
  };

  const openCreateForm = (): void => {
    setEditingPickup(null);
    setFormState({ ...EMPTY_PICKUP_FORM, fecha: todayKey });
    setFormOpen(true);
  };

  const openEditForm = (pickup: LevantarType): void => {
    setEditingPickup(pickup);
    setFormState({
      que: pickup.que || '',
      donde: pickup.donde || '',
      contacto: pickup.contacto || '',
      tel: pickup.tel || '',
      llevar: pickup.llevar || '',
      animalId: pickup.animalId || '',
      fecha: pickup.fecha || '',
      nota: pickup.nota || '',
      urg: Boolean(pickup.urg),
      loLevantoYo: false,
    });
    setFormOpen(true);
  };

  const handleSave = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const que = formState.que.trim().slice(0, 120);
    if (!que) {
      handleToast({
        type: 'warning',
        title: 'Falta el detalle',
        text: 'Contá qué hay que levantar.',
      });
      return;
    }
    setIsSaving(true);
    try {
      const data = {
        que,
        donde: formState.donde.trim(),
        contacto: formState.contacto.trim(),
        tel: formState.tel.trim().slice(0, 30),
        llevar: formState.llevar.trim(),
        animalId: formState.animalId,
        fecha: formState.fecha,
        nota: formState.nota.trim(),
        urg: formState.urg,
      };
      if (editingPickup) {
        await postFirestoreData({
          data,
          currentCollection: 'levantar',
          id: editingPickup.id,
        });
        handleToast({ type: 'success', title: 'Guardado', text: '' });
      } else {
        const pickupId = generateId();
        const iTakeIt = formState.loLevantoYo;
        await postFirestoreData({
          data: {
            ...data,
            estado: 'pendiente',
            toma: iTakeIt ? currentUser.id : '',
            tomaName: iTakeIt ? myName : '',
            a: currentUser.id,
            aName: currentUser.name,
            t: Date.now(),
          },
          currentCollection: 'levantar',
          id: pickupId,
        });
        const message = `🚗 Para levantar: ${que}${data.donde ? ` en ${data.donde}` : ''}${data.fecha ? ` (para el ${formatDateKey(data.fecha)})` : ''}.${iTakeIt ? ` Lo levanta ${myName}.` : ' ¿Alguien de la zona puede? Anotate en Insumos › Para levantar.'}`;
        await postPickupNotice({ que } as LevantarType, message, pickupId);
        handleToast({ type: 'success', title: 'Cargado y avisado en el chat', text: '' });
      }
      setFormOpen(false);
      setEditingPickup(null);
      setFormState(EMPTY_PICKUP_FORM);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_PICKUP_ERROR',
        message: 'Error saving pickup:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateState = async (
    pickup: LevantarType,
    action: 'take' | 'release' | 'done' | 'reopen'
  ): Promise<void> => {
    if (!currentUser) return;
    setProcessingId(pickup.id);
    try {
      let patch: Record<string, unknown>;
      let notice = '';
      if (action === 'take') {
        patch = { toma: currentUser.id, tomaName: myName };
        notice = `🙋 ${myName} levanta: ${pickup.que}${pickup.donde ? ` (${pickup.donde})` : ''}.`;
      } else if (action === 'release') {
        patch = { toma: '', tomaName: '' };
        notice = `🚗 Se liberó: ${pickup.que}${pickup.donde ? ` (${pickup.donde})` : ''} — falta quién lo levante. ¿Alguien puede?`;
      } else if (action === 'done') {
        patch = {
          estado: 'hecho',
          hA: currentUser.id,
          hName: myName,
          hT: Date.now(),
        };
        notice = `✅ ${myName} ya levantó: ${pickup.que}${pickup.llevar ? ` → ${pickup.llevar}` : ''}.`;
      } else {
        patch = { estado: 'pendiente', hA: '', hName: '', hT: 0 };
      }
      await updateDoc(doc(db, 'levantar', pickup.id), patch);
      if (notice) await postPickupNotice(pickup, notice, pickup.id);
      handleToast({
        type: 'success',
        title: action === 'take' ? '¡Gracias! Quedó a tu nombre' : 'Listo',
        text: action === 'done' ? 'Marcado como levantado.' : '',
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'UPDATE_PICKUP_ERROR',
        message: 'Error updating pickup:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!pickupToDelete) return;
    setIsDeleting(true);
    try {
      const noticesSnapshot = await getDocs(
        query(collection(db, 'avisos'), where('ref', '==', pickupToDelete.id))
      );
      await Promise.all(
        noticesSnapshot.docs.map((documentSnapshot) =>
          deleteDoc(documentSnapshot.ref).catch(() => {})
        )
      );
      await deleteFirestoreData({ collection: 'levantar', docId: pickupToDelete.id });
      handleToast({ type: 'success', title: 'Borrado', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_PICKUP_ERROR',
        message: 'Error deleting pickup:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo borrar', text: 'Intentá de nuevo.' });
    } finally {
      setIsDeleting(false);
      setPickupToDelete(null);
    }
  };

  const displayUser = (email?: string, fallback?: string): string => {
    if (!email) return fallback || '';
    if (email === currentUser?.id) return currentUser.name;
    return fallback || userNameByEmail.get(email) || email;
  };

  const renderCard = (pickup: LevantarType): React.ReactElement => {
    const done = pickup.estado === 'hecho';
    const own = pickup.a === currentUser?.id || isAdmin;
    const linkedAnimal = pickup.animalId ? animalNameById.get(pickup.animalId) : undefined;
    const pickupMessage = `¡Hola${pickup.contacto ? ` ${pickup.contacto}` : ''}! Te escribo de PLAM (Por Los Animales Maldonado) por ${pickup.que || 'la donación'} para levantar. ¿Cuándo puedo pasar a buscarlo?`;
    const whatsappUrl = getWhatsAppUrl(pickup.tel, pickupMessage);
    return (
      <article
        key={pickup.id}
        className={`${ADMIN_CARD_CLASS} flex flex-col gap-2 ${
          pickup.urg && !done ? 'border-l-4 border-l-signal' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-lg font-extrabold text-ink">
            {done ? '✅' : '🚗'} {pickup.que || 'Para levantar'}
          </h3>
          {pickup.urg && !done && (
            <span className="rounded-full bg-signal px-2 py-0.5 text-[11px] font-extrabold text-paper-light">
              Urgente
            </span>
          )}
        </div>
        <p className="text-xs font-semibold text-ink/65">
          {pickup.donde ? `📍 ${pickup.donde}` : ''}
          {pickup.fecha ? ` · 📅 para el ${formatDateKey(pickup.fecha)}` : ''}
          {pickup.llevar ? (
            <>
              <br />
              ➡️ Llevar a: <strong>{pickup.llevar}</strong>
            </>
          ) : null}
        </p>
        {(pickup.contacto || pickup.tel) && (
          <p className="text-xs font-semibold text-ink/70">
            👤 {pickup.contacto || 'Contacto'}
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 font-extrabold text-green-forest underline"
              >
                💬 WhatsApp {pickup.tel}
              </a>
            ) : pickup.tel ? (
              ` · ${pickup.tel}`
            ) : null}
          </p>
        )}
        {pickup.nota && (
          <p className="whitespace-pre-wrap text-sm font-semibold text-ink/75">{pickup.nota}</p>
        )}
        {pickup.animalId && (
          <Link
            href={`/plam-admin/casos?animal=${pickup.animalId}`}
            prefetch={false}
            className={ADMIN_SMALL_BUTTON}
          >
            🐾 {linkedAnimal || 'Ver caso'}
          </Link>
        )}
        <div className="flex flex-wrap gap-2 text-[11px] font-extrabold">
          {done ? (
            <span className="rounded-full bg-green-forest/15 px-2 py-0.5 text-green-forest">
              Lo levantó {displayUser(pickup.hA, pickup.hName)}, {formatRelativeTime(pickup.hT)}
            </span>
          ) : pickup.toma ? (
            <span className="rounded-full bg-green-forest/15 px-2 py-0.5 text-green-forest">
              🙋 Lo levanta {displayUser(pickup.toma, pickup.tomaName)}
            </span>
          ) : (
            <span className="rounded-full bg-signal/15 px-2 py-0.5 text-signal">
              Falta quién lo levante
            </span>
          )}
          <span className="rounded-full bg-paper px-2 py-0.5 text-ink/60">
            Lo pidió {displayUser(pickup.a, pickup.aName)}, {formatRelativeTime(pickup.t)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {!done && !pickup.toma && (
            <button
              type="button"
              disabled={processingId === pickup.id}
              onClick={() => void handleUpdateState(pickup, 'take')}
              className={ADMIN_PRIMARY_BUTTON}
            >
              🙋 Yo lo levanto
            </button>
          )}
          {!done && pickup.toma && (pickup.toma === currentUser?.id || own) && (
            <>
              <button
                type="button"
                disabled={processingId === pickup.id}
                onClick={() => void handleUpdateState(pickup, 'done')}
                className={ADMIN_PRIMARY_BUTTON}
              >
                ✅ Ya lo levanté
              </button>
              <button
                type="button"
                disabled={processingId === pickup.id}
                onClick={() => void handleUpdateState(pickup, 'release')}
                className={ADMIN_GHOST_BUTTON}
              >
                No puedo: liberar
              </button>
            </>
          )}
          {done && own && (
            <button
              type="button"
              disabled={processingId === pickup.id}
              onClick={() => void handleUpdateState(pickup, 'reopen')}
              className={ADMIN_GHOST_BUTTON}
            >
              Volver a pendiente
            </button>
          )}
          {own && (
            <>
              <button
                type="button"
                onClick={() => openEditForm(pickup)}
                className={ADMIN_SMALL_BUTTON}
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => setPickupToDelete(pickup)}
                className={ADMIN_SMALL_BUTTON}
              >
                Borrar
              </button>
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <section className="flex max-w-5xl flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-ink/65">
          Donaciones o cosas que hay que pasar a buscar: quién lo levanta y a dónde lo lleva.
        </p>
        <button type="button" onClick={openCreateForm} className={ADMIN_PRIMARY_BUTTON}>
          + Para levantar
        </button>
      </div>

      {pendingPickups.length === 0 ? (
        <div className="admin-empty">
          <p className="font-bold">No hay nada para levantar.</p>
          <p className="text-xs">
            Si alguien dona algo y hay que pasar a buscarlo, cargalo con “+ Para levantar”.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">{pendingPickups.map(renderCard)}</div>
      )}

      {donePickups.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-extrabold text-ink">Ya levantado</h2>
          {donePickups.map(renderCard)}
        </div>
      )}

      <AdminDialog
        isOpen={formOpen}
        title={editingPickup ? 'Editar' : 'Para levantar'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={(event) => void handleSave(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="pickup-what" className={ADMIN_LABEL_CLASS}>
              ¿Qué hay que levantar?
            </label>
            <input
              id="pickup-what"
              type="text"
              required
              maxLength={120}
              value={formState.que}
              onChange={(event) => setFormState({ ...formState, que: event.target.value })}
              placeholder="Ej.: pañales para Leo, bolsa de ración"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="pickup-where" className={ADMIN_LABEL_CLASS}>
              ¿Dónde?
            </label>
            <input
              id="pickup-where"
              type="text"
              value={formState.donde}
              onChange={(event) => setFormState({ ...formState, donde: event.target.value })}
              placeholder="Ej.: San Carlos, calle y número"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pickup-contact" className={ADMIN_LABEL_CLASS}>
                Contacto
              </label>
              <input
                id="pickup-contact"
                type="text"
                value={formState.contacto}
                onChange={(event) => setFormState({ ...formState, contacto: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="pickup-phone" className={ADMIN_LABEL_CLASS}>
                Cel del contacto
              </label>
              <input
                id="pickup-phone"
                type="tel"
                value={formState.tel}
                onChange={(event) => setFormState({ ...formState, tel: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pickup-deliver" className={ADMIN_LABEL_CLASS}>
              ¿A dónde o a quién hay que llevarlo?
            </label>
            <input
              id="pickup-deliver"
              type="text"
              value={formState.llevar}
              onChange={(event) => setFormState({ ...formState, llevar: event.target.value })}
              placeholder="Ej.: a lo de Nathy, a la veterinaria"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pickup-animal" className={ADMIN_LABEL_CLASS}>
                ¿Es para algún animal? (opcional)
              </label>
              <select
                id="pickup-animal"
                value={formState.animalId}
                onChange={(event) => setFormState({ ...formState, animalId: event.target.value })}
                className={ADMIN_SELECT_CLASS}
              >
                <option value="">Ninguno en particular</option>
                {activeAnimals.map((animal) => (
                  <option key={animal.id} value={animal.id}>
                    {animal.name || 'Sin nombre'} ({animal.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pickup-date" className={ADMIN_LABEL_CLASS}>
                ¿Para cuándo? (opcional)
              </label>
              <input
                id="pickup-date"
                type="date"
                value={formState.fecha}
                onChange={(event) => setFormState({ ...formState, fecha: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pickup-notes" className={ADMIN_LABEL_CLASS}>
              Notas
            </label>
            <textarea
              id="pickup-notes"
              rows={3}
              value={formState.nota}
              onChange={(event) => setFormState({ ...formState, nota: event.target.value })}
              placeholder="Horarios en que se puede pasar, referencias…"
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-ink">
            <input
              type="checkbox"
              checked={formState.urg}
              onChange={(event) => setFormState({ ...formState, urg: event.target.checked })}
              className="admin-checkbox"
            />
            Urgente
          </label>
          {!editingPickup && (
            <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-ink">
              <input
                type="checkbox"
                checked={formState.loLevantoYo}
                onChange={(event) =>
                  setFormState({ ...formState, loLevantoYo: event.target.checked })
                }
                className="admin-checkbox"
              />
              Lo levanto yo
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className={ADMIN_GHOST_BUTTON}>
              Cancelar
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
              {isSaving ? 'Guardando…' : editingPickup ? 'Guardar' : 'Cargar y avisar en el chat'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <ConfirmDialog
        isOpen={pickupToDelete !== null}
        title="Borrar para levantar"
        message={`¿Seguro que querés borrar “${pickupToDelete?.que || ''}”?`}
        confirmText={isDeleting ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setPickupToDelete(null)}
      />
    </section>
  );
}
