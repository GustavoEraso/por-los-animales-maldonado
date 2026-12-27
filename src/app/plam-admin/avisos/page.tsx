'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { handlePromiseToast, handleToast } from '@/lib/handleToast';
import { formatRelativeTime } from '@/lib/adminFormat';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import { ADMIN_PANEL_CLASS, ADMIN_PRIMARY_BUTTON, ADMIN_CARD_CLASS } from '@/lib/adminUi';
import type { Animal, AvisoType, UserType } from '@/types';
import { logger } from '@/lib/logger';

/**
 * Team notice board page: feed, urgent notices and animal linking.
 */
export default function AvisosPage(): React.ReactElement {
  const { currentUser, checkIsAdmin } = useAuth();
  const isAdmin = checkIsAdmin();
  const [noticeText, setNoticeText] = useState<string>('');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [animalId, setAnimalId] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [noticeToDelete, setNoticeToDelete] = useState<AvisoType | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const {
    items: avisos,
    loading: loadingAvisos,
    error: avisosError,
  } = useFirestoreCollection<AvisoType>('avisos', {
    orderByField: 't',
    orderDirection: 'desc',
    limitCount: 150,
  });

  const { items: animals } = useFirestoreCollection<Animal>('animals', {
    limitCount: 500,
  });

  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });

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

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id, user.name || ''));
    return map;
  }, [users]);

  const resolveAuthorName = (aviso: AvisoType): string => {
    if (aviso.aName) return aviso.aName;
    if (aviso.a && aviso.a === currentUser?.id) return currentUser.name;
    return (aviso.a && userNameByEmail.get(aviso.a)) || 'Una integrante';
  };

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const trimmedText = noticeText.trim().slice(0, 2000);
    if (!trimmedText || !currentUser) {
      handleToast({
        type: 'warning',
        title: 'Escribí un aviso',
        text: 'Contale algo al equipo antes de enviarlo.',
      });
      return;
    }

    setIsSending(true);
    try {
      const avisoId = generateId();
      await handlePromiseToast(
        postFirestoreData({
          data: {
            txt: trimmedText,
            urg: isUrgent,
            tipo: isUrgent ? 'urgentes' : 'aviso',
            animalId: animalId || '',
            a: currentUser.id,
            aName: currentUser.name,
            t: Date.now(),
          },
          currentCollection: 'avisos',
          id: avisoId,
        }),
        {
          messages: {
            pending: { title: 'Enviando aviso', text: 'Por favor espera…' },
            success: { title: 'Aviso enviado', text: 'El equipo lo va a ver en el tablero.' },
            error: { title: 'Error', text: 'No se pudo enviar el aviso.' },
          },
        }
      );
      void notifyPlamEvent('aviso', avisoId);
      setNoticeText('');
      setIsUrgent(false);
      setAnimalId('');
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_AVISO_ERROR',
        message: 'Error creating notice:',
        data: error,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!noticeToDelete) return;
    setIsDeleting(true);
    try {
      await deleteFirestoreData({ collection: 'avisos', docId: noticeToDelete.id });
      handleToast({
        type: 'success',
        title: 'Aviso borrado',
        text: 'El aviso se eliminó del tablero.',
      });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_AVISO_ERROR',
        message: 'Error deleting notice:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo borrar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsDeleting(false);
      setNoticeToDelete(null);
    }
  };

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header>
          <p className="admin-eyebrow">Equipo</p>
          <h1 className="admin-title mt-2">Avisos</h1>
          <p className="admin-subtitle">
            Lo que necesita saber el equipo: rescates, turnos, faltantes y novedades.
          </p>
        </header>

        <section className={`${ADMIN_PANEL_CLASS} max-w-3xl`}>
          <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-3">
            <label htmlFor="aviso-text" className="admin-label">
              Nuevo aviso
            </label>
            <textarea
              id="aviso-text"
              value={noticeText}
              onChange={(event) => setNoticeText(event.target.value)}
              maxLength={2000}
              required
              rows={3}
              placeholder="Contale algo al equipo: un rescate nuevo, un turno, algo que hace falta…"
              className="min-h-24 w-full rounded-2xl border-2 border-ink/15 bg-paper px-3 py-2 text-sm font-semibold focus:border-green-forest focus:outline-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="aviso-animal" className="admin-label">
                  Vincular a un animal (opcional)
                </label>
                <select
                  id="aviso-animal"
                  value={animalId}
                  onChange={(event) => setAnimalId(event.target.value)}
                  className="min-h-11 w-full rounded-2xl border-2 border-ink/15 bg-paper px-3 text-sm font-semibold"
                >
                  <option value="">Sin animal vinculado</option>
                  {activeAnimals.map((animal) => (
                    <option key={animal.id} value={animal.id}>
                      {animal.name || 'Sin nombre'} ({animal.id})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border-2 border-ink/10 bg-paper px-3 text-sm font-extrabold text-ink">
                <input
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(event) => setIsUrgent(event.target.checked)}
                  className="admin-checkbox"
                />
                Urgente
              </label>
              <button type="submit" disabled={isSending} className={ADMIN_PRIMARY_BUTTON}>
                {isSending ? 'Enviando…' : 'Publicar aviso'}
              </button>
            </div>
          </form>
        </section>

        <section className="flex max-w-3xl flex-col gap-3">
          {loadingAvisos ? (
            <Loader />
          ) : avisosError ? (
            <div className="admin-empty">
              <p className="font-bold text-signal">No se pudieron cargar los avisos.</p>
              <p className="text-xs">{avisosError}</p>
            </div>
          ) : avisos.length === 0 ? (
            <div className="admin-empty">
              <p className="font-bold">Sin avisos todavía.</p>
              <p className="text-xs">Cargá el primero desde el formulario de arriba.</p>
            </div>
          ) : (
            avisos.map((aviso) => {
              const canDelete =
                currentUser &&
                (aviso.a === currentUser.id || (isAdmin && aviso.a !== 'sistema')) &&
                aviso.tipo !== 'liberado' &&
                aviso.tipo !== 'web';
              const linkedAnimalName = aviso.animalId
                ? animalNameById.get(aviso.animalId)
                : undefined;
              return (
                <article
                  key={aviso.id}
                  className={`${ADMIN_CARD_CLASS} ${aviso.urg ? 'border-l-4 border-l-signal' : ''}`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink/55">
                    <span className="font-extrabold text-ink">{resolveAuthorName(aviso)}</span>
                    <span>· {formatRelativeTime(aviso.t)}</span>
                    {aviso.urg && (
                      <span className="inline-flex items-center rounded-full bg-signal px-2 py-0.5 text-[11px] font-extrabold text-paper-light">
                        Urgente
                      </span>
                    )}
                    {aviso.tipo === 'liberado' && (
                      <span className="inline-flex items-center rounded-full bg-sun px-2 py-0.5 text-[11px] font-extrabold text-ink">
                        Horario liberado
                      </span>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setNoticeToDelete(aviso)}
                        className="ml-auto text-[11px] font-extrabold uppercase tracking-wide text-signal underline-offset-2 hover:underline"
                      >
                        Borrar
                      </button>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm font-semibold leading-relaxed text-ink">
                    {aviso.txt}
                  </p>
                  {aviso.animalId && (
                    <Link
                      href={`/plam-admin/animales/${aviso.animalId}`}
                      prefetch={false}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full border-2 border-ink/10 bg-paper px-3 py-1.5 text-xs font-extrabold text-green-forest transition-colors hover:bg-sun"
                    >
                      Ver ficha de {linkedAnimalName || 'el animal'}
                    </Link>
                  )}
                </article>
              );
            })
          )}
        </section>
      </main>

      <ConfirmDialog
        isOpen={noticeToDelete !== null}
        title="Borrar aviso"
        message="¿Seguro que querés borrar este aviso del tablero?"
        confirmText={isDeleting ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setNoticeToDelete(null)}
      />
    </ProtectedRoute>
  );
}
