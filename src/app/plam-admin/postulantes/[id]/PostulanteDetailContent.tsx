'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Loader from '@/components/Loader';
import ProtectedRoute from '@/components/ProtectedRoute';
import ReturnButton from '@/components/ReturnButton';
import { useAuth } from '@/contexts/AuthContext';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { getFirestoreData } from '@/lib/firebase/getFirestoreData';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { handlePromiseToast } from '@/lib/handleToast';
import { logger } from '@/lib/logger';
import {
  addApplicantContact,
  editApplicantName,
  mergeApplicantProfiles,
  resolveApplicantReview,
} from '@/lib/applicants/applicantService';
import { getApplicantContactStatus } from '@/lib/applicants/contacts';
import { resolveApplicantCount } from '@/lib/applicants/counts';
import ApplicantContactsSection from '@/components/ApplicantContactsSection';
import type {
  ApplicantContactIndexEntry,
  ApplicantContactKind,
  ApplicantProfile,
  Animal,
  AnimalTransactionType,
  GoogleFormEntry,
} from '@/types';
import Card from '@/components/Card';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  reviewing: 'En revisión',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-sun/25 text-ink',
  reviewing: 'bg-sun/25 text-ink',
  approved: 'bg-green-forest/15 text-ink',
  rejected: 'bg-signal/15 text-signal',
};

const IDENTITY_STATUS_LABELS: Record<string, string> = {
  active: 'Activa',
  needs_review: 'Requiere revisión',
  merged: 'Fusionada',
};

/**
 * Applicant (ficha de postulante) detail page.
 * Shows the person's identity, contacts, alias history, linked forms, adoption
 * history, notes and blacklist control. Admins can edit the canonical name,
 * add or correct contacts and merge profiles.
 *
 * @example
 * // Accessed via /plam-admin/postulantes/[id]
 */
export default function PostulanteDetailContent({ applicantId }: { applicantId: string }) {
  const { currentUser, checkIsAdmin } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<ApplicantProfile | null>(null);
  const [forms, setForms] = useState<GoogleFormEntry[]>([]);
  const [transactions, setTransactions] = useState<AnimalTransactionType[]>([]);
  const [transactionAnimals, setTransactionAnimals] = useState<Record<string, Animal>>({});
  const [updatingBlacklist, setUpdatingBlacklist] = useState<boolean>(false);
  const [blacklistReason, setBlacklistReason] = useState<string>('');
  const [showBlacklistModal, setShowBlacklistModal] = useState<boolean>(false);
  const [showResolveReviewModal, setShowResolveReviewModal] = useState<boolean>(false);
  const [reviewNote, setReviewNote] = useState<string>('');
  const [resolvingReview, setResolvingReview] = useState<boolean>(false);
  const [noteText, setNoteText] = useState<string>('');
  const [addingNote, setAddingNote] = useState<boolean>(false);
  const [showEditNameModal, setShowEditNameModal] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>('');
  const [savingName, setSavingName] = useState<boolean>(false);
  const [showAddContactModal, setShowAddContactModal] = useState<boolean>(false);
  const [contactKind, setContactKind] = useState<ApplicantContactKind>('celular');
  const [contactLabel, setContactLabel] = useState<string>('');
  const [contactInput, setContactInput] = useState<string>('');
  const [savingContact, setSavingContact] = useState<boolean>(false);
  const [showMergeModal, setShowMergeModal] = useState<boolean>(false);
  const [mergeSearch, setMergeSearch] = useState<string>('');
  const [mergeCandidates, setMergeCandidates] = useState<ApplicantProfile[]>([]);
  const [selectedMergeTarget, setSelectedMergeTarget] = useState<ApplicantProfile | null>(null);
  const [loadingCandidates, setLoadingCandidates] = useState<boolean>(false);
  const [merging, setMerging] = useState<boolean>(false);
  /**
   * Contacts of this profile that also belong to other profiles, keyed by
   * `${type}:${normalizedValue}`. Verified live on every profile load.
   */
  const [contactConflicts, setContactConflicts] = useState<
    Record<string, { applicantId: string; name: string }[]>
  >({});

  const isAdmin = checkIsAdmin();

  // Live verification: only confirmed contacts are indexed, so only those can
  // have coincidences with other profiles. Pending/discarded rows are skipped.
  useEffect(() => {
    if (!profile) {
      setContactConflicts({});
      return;
    }

    const confirmedContacts = (profile.contacts ?? []).filter(
      (contact) =>
        getApplicantContactStatus(contact) === 'confirmed' && Boolean(contact.normalizedValue)
    );

    if (confirmedContacts.length === 0) {
      setContactConflicts({});
      return;
    }

    let cancelled = false;

    const loadContactConflicts = async () => {
      const entries: Array<[string, { applicantId: string; name: string }[]]> = await Promise.all(
        confirmedContacts.map(
          async (contact): Promise<[string, { applicantId: string; name: string }[]]> => {
            const key = `${contact.type}:${contact.normalizedValue}`;
            try {
              const indexEntry = await getFirestoreDocById<ApplicantContactIndexEntry>({
                currentCollection: 'applicantContactIndex',
                id: key,
              });
              const otherIds = (indexEntry?.applicantIds ?? []).filter((id) => id !== profile.id);
              if (otherIds.length === 0) return [key, []];

              const others = await Promise.all(
                otherIds.map(async (otherId) => {
                  const otherProfile = await getFirestoreDocById<ApplicantProfile>({
                    currentCollection: 'applicantProfiles',
                    id: otherId,
                  });
                  return { applicantId: otherId, name: otherProfile?.canonicalName ?? otherId };
                })
              );
              return [key, others];
            } catch (error) {
              logger({
                level: 'error',
                code: 'FETCH_CONTACT_CONFLICT_ERROR',
                message: `Could not verify contact conflicts for ${key}`,
                data: error,
              });
              return [key, []];
            }
          }
        )
      );

      if (cancelled) return;
      const conflicts: Record<string, { applicantId: string; name: string }[]> = {};
      for (const [key, others] of entries) {
        if (others.length > 0) conflicts[key] = others;
      }
      setContactConflicts(conflicts);
    };

    loadContactConflicts();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  useEffect(() => {
    if (!applicantId) return;

    const fetchProfile = async () => {
      try {
        const data = await getFirestoreDocById<ApplicantProfile>({
          currentCollection: 'applicantProfiles',
          id: applicantId,
        });
        setProfile(data ? { ...data, id: applicantId } : null);
        setBlacklistReason(data?.blacklist?.reason ?? '');
        setNameInput(data?.canonicalName ?? '');
      } catch (error) {
        console.error('[FETCH_APPLICANT_ERROR]', error);
        logger({
          level: 'error',
          code: 'FETCH_APPLICANT_ERROR',
          message: 'Error fetching applicant profile:',
          data: error,
        });
      }
    };

    const fetchForms = async () => {
      try {
        const data = await getFirestoreData({
          currentCollection: 'googleForms',
          filter: [['applicantId', '==', applicantId]],
        });
        const sorted = (data as GoogleFormEntry[]).sort((a, b) =>
          (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
        );
        setForms(sorted);
      } catch (error) {
        console.error('[FETCH_APPLICANT_FORMS_ERROR]', error);
        logger({
          level: 'error',
          code: 'FETCH_APPLICANT_FORMS_ERROR',
          message: 'Error fetching applicant forms:',
          data: error,
        });
      }
    };

    const fetchTransactions = async () => {
      try {
        const data = await getFirestoreData({
          currentCollection: 'animalTransactions',
          filter: [['applicantId', '==', applicantId]],
        });
        const history = (data as AnimalTransactionType[]).filter(
          (transaction) =>
            transaction.transactionType === 'adoption' || transaction.transactionType === 'return'
        );
        const sorted = history.sort((a, b) =>
          (b.date ?? '').toString().localeCompare((a.date ?? '').toString())
        );
        setTransactions(sorted);

        const animalIds = [...new Set(sorted.map((transaction) => transaction.id))];
        const animalEntries = await Promise.all(
          animalIds.map(async (id) => {
            const animal = await getFirestoreDocById<Animal>({
              currentCollection: 'animals',
              id,
            });
            return animal ? { id, animal } : null;
          })
        );

        const animalsById: Record<string, Animal> = {};
        for (const entry of animalEntries) {
          if (entry) animalsById[entry.id] = entry.animal;
        }
        setTransactionAnimals(animalsById);
      } catch (error) {
        console.error('[FETCH_APPLICANT_TRANSACTIONS_ERROR]', error);
        logger({
          level: 'error',
          code: 'FETCH_APPLICANT_TRANSACTIONS_ERROR',
          message: 'Error fetching applicant transactions:',
          data: error,
        });
      }
    };

    Promise.all([fetchProfile(), fetchForms(), fetchTransactions()]).finally(() =>
      setLoading(false)
    );
  }, [applicantId]);

  const handleAddNote = async (): Promise<void> => {
    if (!profile || !currentUser || !noteText.trim()) return;

    const newNote = {
      text: noteText.trim(),
      createdBy: currentUser.id,
      createdByName: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    const nextNotes = [...(profile.notes ?? []), newNote];

    setAddingNote(true);
    const promise = (async () => {
      await createAuditLog({
        type: 'applicant',
        action: 'update',
        entityId: applicantId,
        entityName: profile.canonicalName ?? applicantId,
        modifiedBy: currentUser.id,
        modifiedByName: currentUser.name,
        changes: { before: { notesCount: profile.notes?.length ?? 0 }, after: { noteAdded: true } },
      });
      await postFirestoreData<Partial<ApplicantProfile>>({
        data: { notes: nextNotes, updatedAt: newNote.createdAt },
        currentCollection: 'applicantProfiles',
        id: applicantId,
      });
      setProfile({ ...profile, notes: nextNotes });
      setNoteText('');
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Guardando nota...', text: '' },
        success: { title: 'Nota agregada', text: 'La nota se guardó correctamente.' },
        error: { title: 'Error', text: 'No se pudo guardar la nota.' },
      },
    }).finally(() => {
      setAddingNote(false);
    });
  };

  const handleToggleBlacklist = async () => {
    if (!profile || !currentUser) return;

    const currentlyActive = profile.blacklist?.active ?? false;
    const nextActive = !currentlyActive;

    if (nextActive && !blacklistReason.trim()) {
      handlePromiseToast(Promise.reject(new Error('missing reason')), {
        messages: {
          pending: { title: '', text: '' },
          success: { title: '', text: '' },
          error: { title: 'Falta el motivo', text: 'Ingresá un motivo para la lista negra.' },
        },
      });
      return;
    }

    const now = new Date().toISOString();
    const previous = profile.blacklist;
    const updatedBlacklist = {
      active: nextActive,
      reason: blacklistReason.trim() || null,
      activatedAt: nextActive ? now : (profile.blacklist?.activatedAt ?? null),
      activatedBy: nextActive ? currentUser.id : (profile.blacklist?.activatedBy ?? null),
      updatedAt: now,
      updatedBy: currentUser.id,
    };

    setUpdatingBlacklist(true);
    const promise = (async () => {
      await createAuditLog({
        type: 'applicant',
        action: 'update',
        entityId: applicantId,
        entityName: profile.canonicalName ?? applicantId,
        modifiedBy: currentUser.id,
        modifiedByName: currentUser.name,
        changes: { before: { blacklist: previous }, after: { blacklist: updatedBlacklist } },
      });
      await postFirestoreData<Partial<ApplicantProfile>>({
        data: { blacklist: updatedBlacklist, updatedAt: now },
        currentCollection: 'applicantProfiles',
        id: applicantId,
      });
      setProfile({ ...profile, blacklist: updatedBlacklist, updatedAt: now });
      setShowBlacklistModal(false);
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Guardando...', text: 'Actualizando lista negra' },
        success: {
          title: nextActive ? 'Lista negra activada' : 'Lista negra desactivada',
          text: nextActive
            ? 'El postulante no recibirá evaluación automática'
            : 'Se reactivó la evaluación automática',
        },
        error: { title: 'Error', text: 'No se pudo actualizar la lista negra' },
      },
    }).finally(() => {
      setUpdatingBlacklist(false);
    });
  };

  const handleSaveName = async (): Promise<void> => {
    if (!profile || !currentUser) return;
    setSavingName(true);
    const promise = (async () => {
      await editApplicantName(profile, nameInput, { id: currentUser.id, name: currentUser.name });
      setProfile((prev) =>
        prev
          ? { ...prev, canonicalName: nameInput.trim(), updatedAt: new Date().toISOString() }
          : prev
      );
      setShowEditNameModal(false);
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Guardando nombre...', text: '' },
        success: { title: 'Nombre actualizado', text: 'El nombre principal se actualizó.' },
        error: { title: 'Error', text: 'No se pudo actualizar el nombre.' },
      },
    }).finally(() => setSavingName(false));
  };

  const openAddContactModal = (): void => {
    setContactKind('celular');
    setContactLabel('');
    setContactInput('');
    setShowAddContactModal(true);
  };

  const handleSaveContact = async (): Promise<void> => {
    if (!profile || !currentUser) return;
    setSavingContact(true);
    const promise = (async () => {
      const nextContacts = await addApplicantContact(
        profile,
        contactKind,
        contactInput,
        contactLabel,
        {
          id: currentUser.id,
          name: currentUser.name,
        }
      );
      setProfile((prev) =>
        prev ? { ...prev, contacts: nextContacts, updatedAt: new Date().toISOString() } : prev
      );
      setContactInput('');
      setContactLabel('');
      setShowAddContactModal(false);
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Guardando contacto...', text: '' },
        success: {
          title: 'Contacto agregado',
          text: 'El contacto quedó confirmado. Los de tipo Otro son solo visibles.',
        },
        error: { title: 'Error', text: 'No se pudo guardar el contacto.' },
      },
    }).finally(() => setSavingContact(false));
  };

  const handleResolveReview = async (): Promise<void> => {
    if (!profile || !currentUser) return;

    setResolvingReview(true);
    const promise = (async () => {
      await resolveApplicantReview(profile, reviewNote, {
        id: currentUser.id,
        name: currentUser.name,
      });

      const nowIso = new Date().toISOString();
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              identityStatus: 'active',
              identityReviewReason: null,
              identityReviewNote: reviewNote.trim() || null,
              identityReviewedAt: nowIso,
              identityReviewedBy: currentUser.id,
              updatedAt: nowIso,
            }
          : prev
      );
      setShowResolveReviewModal(false);
      setReviewNote('');
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Resolviendo revisión...', text: '' },
        success: {
          title: 'Revisión resuelta',
          text: 'La ficha quedó activa. Si sigue en lista negra, el bloqueo continúa.',
        },
        error: { title: 'Error', text: 'No se pudo resolver la revisión.' },
      },
    }).finally(() => setResolvingReview(false));
  };

  const handleSearchMergeCandidates = async (): Promise<void> => {
    if (!profile || !mergeSearch.trim()) return;
    setLoadingCandidates(true);
    try {
      const term = mergeSearch.trim().toLowerCase();
      const data = await getFirestoreData({
        currentCollection: 'applicantProfiles',
      });
      const candidates = (data as ApplicantProfile[]).filter(
        (candidate) =>
          candidate.id !== profile.id &&
          (candidate.canonicalName?.toLowerCase().includes(term) ||
            candidate.nameAliases?.some((alias) => alias.toLowerCase().includes(term)) ||
            candidate.contacts?.some((contact) => contact.value.toLowerCase().includes(term)))
      );
      setMergeCandidates(candidates.slice(0, 20));
    } catch (error) {
      console.error('[MERGE_SEARCH_ERROR]', error);
      logger({
        level: 'error',
        code: 'MERGE_SEARCH_ERROR',
        message: 'Error searching merge candidates:',
        data: error,
      });
    } finally {
      setLoadingCandidates(false);
    }
  };

  const handleMerge = async (): Promise<void> => {
    if (!profile || !currentUser || !selectedMergeTarget) return;
    setMerging(true);
    const promise = (async () => {
      await mergeApplicantProfiles(profile, selectedMergeTarget, {
        id: currentUser.id,
        name: currentUser.name,
      });
      // Navigate to the surviving profile after a successful merge.
      router.push(`/plam-admin/postulantes/${selectedMergeTarget.id}`);
    })();

    await handlePromiseToast(promise, {
      messages: {
        pending: { title: 'Fusionando fichas...', text: 'Reasignando formularios y contactos.' },
        success: { title: 'Fichas fusionadas', text: 'Se fusionó la ficha correctamente.' },
        error: { title: 'Error', text: 'No se pudieron fusionar las fichas.' },
      },
    }).finally(() => {
      setMerging(false);
      setShowMergeModal(false);
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader />
      </div>
    );
  }

  if (!profile) {
    return (
      <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <p className="text-ink/60">Postulante no encontrado.</p>
          <ReturnButton />
        </div>
      </ProtectedRoute>
    );
  }

  const isBlacklisted = profile.blacklist?.active ?? false;
  const identityStatus = profile.identityStatus ?? 'active';
  const formsCount = profile.formsCount ?? forms.length;
  // Stored counters can be corrupted by legacy writes, so fall back to the
  // adoption/return transactions already loaded for this profile.
  const adoptionCount = resolveApplicantCount(profile.adoptionCount, transactions, 'adoption');
  const returnCount = resolveApplicantCount(profile.returnCount, transactions, 'return');
  const activeContactCount = (profile.contacts ?? []).filter(
    (contact) => getApplicantContactStatus(contact) !== 'discarded'
  ).length;
  // One card per animal, showing its latest adoption/return event. The full
  // event history lives in the animal timeline.
  const seenHistoryAnimalIds = new Set<string>();
  const historyTransactions = transactions.filter((transaction) => {
    if (seenHistoryAnimalIds.has(transaction.id)) return false;
    seenHistoryAnimalIds.add(transaction.id);
    return true;
  });
  const isNeedsReview = identityStatus === 'needs_review';
  const reviewReasonLabel =
    profile.identityReviewReason === 'blacklist_merge'
      ? 'Fusión con una ficha en lista negra'
      : profile.identityReviewReason === 'manual'
        ? 'Marcada manualmente'
        : 'Sin motivo registrado';

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div className="flex items-start gap-3">
          <ReturnButton />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="admin-title">{profile.canonicalName ?? 'Sin nombre'}</h1>
              <span className="text-xs px-2 py-0.5 rounded-full bg-paper text-ink/70 font-medium">
                {IDENTITY_STATUS_LABELS[identityStatus] ?? identityStatus}
              </span>
            </div>
            {isNeedsReview && (
              <p className="text-xs text-ink/80 mt-1">Requiere revisión: {reviewReasonLabel}</p>
            )}
            {profile.lastSeenAt && (
              <p className="text-xs text-ink/50 mt-0.5">
                Última actividad:{' '}
                {new Date(profile.lastSeenAt).toLocaleDateString('es-UY', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}
            {profile.firstSeenAt && (
              <p className="text-xs text-ink/50 mt-0.5">
                Primer contacto:{' '}
                {new Date(profile.firstSeenAt).toLocaleDateString('es-UY', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}
            {profile.identityReviewedAt && !isNeedsReview && (
              <p className="text-xs text-ink/50 mt-0.5">
                Revisión resuelta por {profile.identityReviewedBy ?? '—'} el{' '}
                {new Date(profile.identityReviewedAt).toLocaleDateString('es-UY')}
                {profile.identityReviewNote ? ` · ${profile.identityReviewNote}` : ''}
              </p>
            )}
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setNameInput(profile.canonicalName ?? '');
                setShowEditNameModal(true);
              }}
              className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-semibold text-ink/80"
            >
              Editar nombre
            </button>
            <button
              type="button"
              onClick={openAddContactModal}
              className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-semibold text-ink/80"
            >
              Agregar contacto
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMergeModal(true);
                setMergeSearch('');
                setMergeCandidates([]);
                setSelectedMergeTarget(null);
              }}
              className="px-4 py-2 rounded-2xl bg-sun/25 hover:bg-sun/35 text-sm font-semibold text-ink"
            >
              Fusionar fichas
            </button>
            {isNeedsReview && (
              <button
                type="button"
                onClick={() => {
                  setReviewNote('');
                  setShowResolveReviewModal(true);
                }}
                className="px-4 py-2 rounded-2xl bg-sun/25 hover:bg-sun/35 text-sm font-semibold text-ink"
              >
                Resolver revisión
              </button>
            )}
          </div>
        )}

        {isBlacklisted && (
          <div className="flex flex-col gap-1 bg-signal/10 border-2 border-signal/20 rounded-2xl p-4">
            <span className="text-sm font-semibold text-signal">En lista negra</span>
            {profile.blacklist?.reason && (
              <p className="text-sm text-signal">{profile.blacklist.reason}</p>
            )}
            {profile.blacklist?.updatedAt && (
              <p className="text-xs text-signal">
                Actualizado por {profile.blacklist.updatedBy ?? '—'} el{' '}
                {new Date(profile.blacklist.updatedAt).toLocaleDateString('es-UY')}
              </p>
            )}
          </div>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowBlacklistModal(true)}
            disabled={updatingBlacklist}
            className={`self-start px-4 py-2 rounded-2xl text-sm font-semibold text-paper-light transition-colors disabled:opacity-50 ${
              isBlacklisted ? 'bg-ink/40 hover:bg-ink/60' : 'bg-signal hover:bg-signal/80'
            }`}
          >
            {isBlacklisted ? 'Quitar de lista negra' : 'Agregar a lista negra'}
          </button>
        )}

        {showBlacklistModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
            <div className="w-full max-w-md bg-paper-light rounded-sticker p-6 flex flex-col gap-4">
              <h2 className="text-lg font-bold text-ink">
                {isBlacklisted ? 'Desactivar lista negra' : 'Agregar a lista negra'}
              </h2>
              <p className="text-sm text-ink/70">
                La lista negra impide que un nuevo formulario de este postulante reciba evaluación
                automática de IA.
              </p>
              {!isBlacklisted && (
                <textarea
                  value={blacklistReason}
                  onChange={(event) => setBlacklistReason(event.target.value)}
                  placeholder="Motivo de la lista negra..."
                  aria-label="Motivo de la lista negra"
                  rows={3}
                  className="px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-signal"
                />
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBlacklistModal(false)}
                  className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-medium text-ink/80"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleToggleBlacklist}
                  disabled={updatingBlacklist}
                  className="px-4 py-2 rounded-2xl bg-signal hover:bg-signal/80 text-sm font-semibold text-paper-light disabled:opacity-50"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        )}

        {showResolveReviewModal && isNeedsReview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
            <div className="w-full max-w-md bg-paper-light rounded-sticker p-6 flex flex-col gap-4">
              <h2 className="text-lg font-bold text-ink">Resolver revisión de identidad</h2>

              <div className="bg-sun/15 border-2 border-sun rounded-2xl p-3">
                <p className="text-xs font-semibold text-ink/80">Motivo</p>
                <p className="text-sm text-ink mt-0.5">{reviewReasonLabel}</p>
              </div>

              {isBlacklisted && (
                <p className="text-sm text-signal bg-signal/10 border-2 border-signal/20 rounded-2xl p-3">
                  Esta ficha sigue en lista negra. Resolver la revisión no la quita de la lista
                  negra: el bloqueo continúa.
                </p>
              )}

              <div className="flex flex-col gap-1">
                <label htmlFor="review-note" className="admin-label">
                  Nota de revisión (opcional)
                </label>
                <textarea
                  id="review-note"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  placeholder="Ej.: revisé la lista negra y los contactos..."
                  rows={3}
                  className="px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-green-forest"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowResolveReviewModal(false)}
                  disabled={resolvingReview}
                  className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-medium text-ink/80 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleResolveReview}
                  disabled={resolvingReview}
                  className="px-4 py-2 rounded-2xl bg-ink hover:bg-ink/90 text-sm font-semibold text-paper-light disabled:opacity-50"
                >
                  Marcar como revisada
                </button>
              </div>
            </div>
          </div>
        )}

        {showEditNameModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
            <div className="w-full max-w-md bg-paper-light rounded-sticker p-6 flex flex-col gap-4">
              <h2 className="text-lg font-bold text-ink">Editar nombre principal</h2>
              <input
                type="text"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                placeholder="Nombre principal..."
                aria-label="Nombre principal"
                className="px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-green-forest"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditNameModal(false)}
                  className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-medium text-ink/80"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveName}
                  disabled={savingName || !nameInput.trim()}
                  className="px-4 py-2 rounded-2xl bg-green-forest hover:bg-green-dark text-sm font-semibold text-paper-light disabled:opacity-50"
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        )}

        {showAddContactModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
            <div className="w-full max-w-md bg-paper-light rounded-sticker p-6 flex flex-col gap-4">
              <h2 className="text-lg font-bold text-ink">Agregar contacto</h2>
              <div className="flex flex-col gap-2">
                <select
                  value={contactKind}
                  onChange={(event) => setContactKind(event.target.value as ApplicantContactKind)}
                  aria-label="Tipo de contacto"
                  className="px-3 py-2 rounded-2xl border-2 border-ink/10 bg-paper-light text-sm focus:outline-none focus:ring-2 focus:ring-green-forest"
                >
                  <option value="celular">Celular</option>
                  <option value="email">Email</option>
                  <option value="other">Otro</option>
                </select>
                <input
                  type="text"
                  value={contactLabel}
                  onChange={(event) => setContactLabel(event.target.value)}
                  list="manual-contact-label-suggestions"
                  placeholder="Etiqueta (opcional, ej. Pareja)"
                  aria-label="Etiqueta del contacto"
                  className="px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-green-forest"
                />
                <input
                  type={
                    contactKind === 'email' ? 'email' : contactKind === 'celular' ? 'tel' : 'text'
                  }
                  value={contactInput}
                  onChange={(event) => setContactInput(event.target.value)}
                  placeholder={contactKind === 'email' ? 'persona@correo.com' : '099 123 456'}
                  aria-label="Nuevo contacto"
                  className="px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-green-forest"
                />
                <datalist id="manual-contact-label-suggestions">
                  <option value="Familiar" />
                  <option value="Pareja" />
                  <option value="Vecino/a" />
                  <option value="Veterinario/a" />
                  <option value="Trabajo" />
                  <option value="Amigo/a" />
                  <option value="Rescatista" />
                </datalist>
                <p className="text-xs text-ink/60">
                  Los contactos de tipo Otro son solo visibles: no se usan para coincidencias.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddContactModal(false)}
                  className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-medium text-ink/80"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveContact}
                  disabled={savingContact || !contactInput.trim()}
                  className="px-4 py-2 rounded-2xl bg-green-forest hover:bg-green-dark text-sm font-semibold text-paper-light disabled:opacity-50"
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        )}

        {showMergeModal && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/50 p-4 pt-10 overflow-y-auto">
            <div className="w-full max-w-lg bg-paper-light rounded-sticker p-6 flex flex-col gap-4">
              <h2 className="text-lg font-bold text-ink">Fusionar fichas</h2>
              <p className="text-sm text-ink/70">
                Fusionar <strong>{profile.canonicalName ?? profile.id}</strong> dentro de otra ficha
                moverá sus formularios, adopciones, contactos y notas a la ficha destino. Esta
                acción no se puede deshacer.
              </p>
              <input
                type="search"
                value={mergeSearch}
                onChange={(event) => setMergeSearch(event.target.value)}
                placeholder="Buscar ficha destino por nombre o contacto..."
                aria-label="Buscar ficha destino"
                className="px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-sun"
              />
              <button
                type="button"
                onClick={handleSearchMergeCandidates}
                disabled={loadingCandidates || !mergeSearch.trim()}
                className="self-start px-4 py-2 rounded-2xl bg-sun hover:bg-sun/90 text-sm font-semibold text-ink disabled:opacity-50"
              >
                Buscar
              </button>

              {selectedMergeTarget && (
                <div className="flex items-center gap-2 bg-sun/15 border-2 border-sun rounded-2xl p-3">
                  <span className="text-sm font-semibold text-ink">Destino:</span>
                  <span className="text-sm text-ink/80 truncate flex-1">
                    {selectedMergeTarget.canonicalName ?? selectedMergeTarget.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMergeTarget(null)}
                    className="text-xs text-ink/80 underline"
                  >
                    Cambiar
                  </button>
                </div>
              )}

              {!selectedMergeTarget && mergeCandidates.length > 0 && (
                <ul className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {mergeCandidates.map((candidate) => (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedMergeTarget(candidate)}
                        className="w-full text-left flex items-center gap-3 bg-paper rounded-2xl border-2 border-ink/10 p-3 hover:border-sun transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-ink truncate">
                            {candidate.canonicalName ?? 'Sin nombre'}
                          </p>
                          <p className="text-xs text-ink/50 truncate">
                            {candidate.contacts
                              ?.filter((contact) => contact.type === 'email')
                              .map((contact) => contact.value)
                              .join(', ') || 'sin email'}
                          </p>
                        </div>
                        <span className="text-xs text-ink/60 shrink-0">
                          {candidate.formsCount ?? 0} form.
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMergeModal(false)}
                  className="px-4 py-2 rounded-2xl bg-paper hover:bg-ink/10 text-sm font-medium text-ink/80"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleMerge}
                  disabled={merging || !selectedMergeTarget}
                  className="px-4 py-2 rounded-2xl bg-sun hover:bg-sun/80 text-sm font-semibold text-ink disabled:opacity-50"
                >
                  Confirmar fusión
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Summary */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-4">
            <p className="font-display text-3xl font-extrabold leading-none text-ink">
              {formsCount}
            </p>
            <p className="text-xs text-ink/60">Formularios</p>
          </div>
          <div className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-4">
            <p className="font-display text-3xl font-extrabold leading-none text-ink">
              {adoptionCount}
            </p>
            <p className="text-xs text-ink/60">Adopciones</p>
          </div>
          <div className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-4">
            <p className="font-display text-3xl font-extrabold leading-none text-ink">
              {returnCount}
            </p>
            <p className="text-xs text-ink/60">Retornos</p>
          </div>
          <div className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-4">
            <p className="font-display text-3xl font-extrabold leading-none text-ink">
              {activeContactCount}
            </p>
            <p className="text-xs text-ink/60">Contactos</p>
          </div>
        </section>

        {/* Contacts */}
        <ApplicantContactsSection
          profile={profile}
          contactConflicts={contactConflicts}
          isAdmin={isAdmin}
          onContactsChanged={(contacts) =>
            setProfile((prev) =>
              prev ? { ...prev, contacts, updatedAt: new Date().toISOString() } : prev
            )
          }
          onAddContact={openAddContactModal}
        />

        {/* Aliases */}
        {profile.nameAliases && profile.nameAliases.length > 0 && (
          <section className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-6">
            <h2 className="text-xl font-bold text-ink">Nombres usados</h2>
            <div className="flex flex-wrap gap-2 mt-3">
              {profile.nameAliases.map((alias, index) => (
                <span
                  key={`${alias}-${index}`}
                  className="text-xs px-2 py-1 rounded-full bg-paper border-2 border-ink/10 text-ink/70"
                >
                  {alias}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Linked forms */}
        <section className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-6">
          <h2 className="text-xl font-bold text-ink">Formularios</h2>
          {forms.length > 0 ? (
            <ul className="flex flex-col gap-2 mt-3">
              {forms.map((form) => {
                const status = form.status ?? 'pending';
                const score = form.evaluation?.score;
                return (
                  <li key={form.id}>
                    <Link
                      href={`/plam-admin/formularios/${form.id}`}
                      className="flex items-center gap-3 bg-paper rounded-2xl border-2 border-ink/10 p-3 hover:border-green-forest transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-ink/60">
                          {form.createdAt
                            ? new Date(form.createdAt).toLocaleDateString('es-UY', {
                                day: '2-digit',
                                month: 'long',
                                year: 'numeric',
                              })
                            : '—'}
                        </p>
                        {form.selectedPet && (
                          <p className="text-xs text-ink/50 truncate">
                            Mascota: {form.selectedPet}
                          </p>
                        )}
                        {form.decisionReason && (
                          <p className="text-xs text-ink/60 mt-1">Motivo: {form.decisionReason}</p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[status]}`}
                        >
                          {STATUS_LABELS[status]}
                        </span>
                        {score !== undefined && (
                          <span className="text-xs font-semibold text-ink/70">Score {score}</span>
                        )}
                        {form.evaluationState === 'skipped_blacklist' && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-signal/15 text-signal">
                            Evaluación omitida
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink/50 mt-3">Este postulante aún no tiene formularios.</p>
          )}
        </section>

        {/* Adoptions / returns history */}
        <section className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-6">
          <h2 className="text-xl font-bold text-ink">Adopciones y retornos</h2>
          {historyTransactions.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
              {historyTransactions.map((transaction) => {
                const animal = transactionAnimals[transaction.id];
                const cardAnimal: Animal | null = animal
                  ? {
                      ...animal,
                      id: animal.id || transaction.id,
                      name: animal.name || transaction.name || 'Sin nombre',
                      gender: animal.gender || 'macho',
                      lifeStage: animal.lifeStage || 'adulto',
                      status: animal.status || 'transitorio',
                      images: animal.images?.length
                        ? animal.images
                        : transaction.img
                          ? [transaction.img]
                          : [],
                    }
                  : null;
                const dateLabel = transaction.date
                  ? new Date(transaction.date).toLocaleDateString('es-UY', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    })
                  : 'Fecha desconocida';

                return (
                  <div
                    key={`${transaction.id}-${transaction.date}-${transaction.transactionType}`}
                    className="flex flex-col gap-2"
                  >
                    {cardAnimal ? (
                      <Card
                        animal={cardAnimal}
                        href={`/plam-admin/animales/${cardAnimal.id}`}
                        adminView
                      />
                    ) : (
                      <div className="flex flex-1 items-center justify-center rounded-sticker border-2 border-ink/10 bg-paper p-6 text-center text-sm text-ink/60">
                        {transaction.name || transaction.contactName || 'Animal no encontrado'}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          transaction.transactionType === 'adoption'
                            ? 'bg-green-forest/15 text-green-forest'
                            : 'bg-sun/25 text-ink/80'
                        }`}
                      >
                        {transaction.transactionType === 'adoption' ? 'Adopción' : 'Retorno'}
                      </span>
                      <span className="text-xs text-ink/50">{dateLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-ink/50 mt-3">Sin adopciones ni retornos registrados.</p>
          )}
        </section>

        {/* Notes */}
        <section className="bg-paper-light rounded-sticker border-2 border-ink/5 shadow-sticker-sm p-6">
          <h2 className="text-xl font-bold text-ink">Notas</h2>
          <div className="flex gap-2 mt-3">
            <input
              type="text"
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              placeholder="Agregar una nota general..."
              aria-label="Nueva nota"
              className="flex-1 px-3 py-2 rounded-2xl border-2 border-ink/10 text-sm focus:outline-none focus:ring-2 focus:ring-green-forest"
            />
            <button
              type="button"
              onClick={handleAddNote}
              disabled={addingNote || !noteText.trim()}
              className="px-4 py-2 rounded-2xl bg-green-forest hover:bg-green-dark text-sm font-semibold text-paper-light disabled:opacity-50"
            >
              Agregar
            </button>
          </div>
          {(profile.notes ?? []).length > 0 ? (
            <ul className="flex flex-col gap-2 mt-3">
              {profile.notes!.map((note, index) => (
                <li key={index} className="bg-paper rounded-2xl border-2 border-ink/10 p-3">
                  <p className="text-sm text-ink">{note.text}</p>
                  <p className="text-xs text-ink/50 mt-1">
                    {note.createdByName ?? note.createdBy} ·{' '}
                    {new Date(note.createdAt).toLocaleString('es-UY', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink/50 mt-3">Sin notas por el momento.</p>
          )}
        </section>
      </main>
    </ProtectedRoute>
  );
}
