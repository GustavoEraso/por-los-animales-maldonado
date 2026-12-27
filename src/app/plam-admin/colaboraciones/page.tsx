'use client';

import { useEffect, useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import ProtectedRoute from '@/components/ProtectedRoute';
import FinanceGuard from '@/components/FinanceGuard';
import Loader from '@/components/Loader';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import UploadImages from '@/elements/UploadImage';
import UploadPdf from '@/elements/UploadPdf';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { handlePromiseToast, handleToast } from '@/lib/handleToast';
import { notifyPlamEvent } from '@/lib/plamNotify';
import generateId from '@/lib/generateId';
import { logger } from '@/lib/logger';
import { formatDateKey, formatMoney, formatRelativeTime, getTodayKeyUY } from '@/lib/adminFormat';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CHIP_CLASS,
  ADMIN_DANGER_BUTTON,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PANEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SELECT_CLASS,
  ADMIN_SMALL_BUTTON,
  ADMIN_TEXTAREA_CLASS,
} from '@/lib/adminUi';
import type {
  Animal,
  ColabConfigType,
  ColabDestination,
  ColabType,
  FinanceAccountType,
  FinanceMovementType,
  Img,
  PdfMetadata,
  UserType,
} from '@/types';

const COLAB_STATE_LABELS: Record<string, string> = {
  pendiente: 'Por verificar',
  verificado: 'Verificado 👍',
  noaparece: 'No aparece en la cuenta',
};

const COLAB_STATE_CLASSES: Record<string, string> = {
  pendiente: 'bg-sun/40 text-ink',
  verificado: 'bg-green-forest/15 text-green-forest',
  noaparece: 'bg-signal/15 text-signal',
};

interface ColabDetailDialogProps {
  colab: ColabType;
  accounts: FinanceAccountType[];
  destinations: ColabDestination[];
  animalNames: Map<string, string>;
  currentUser: { id: string; name: string } | null;
  onClose: () => void;
}

/**
 * Detail and verification dialog for a donation receipt.
 */
function ColabDetailDialog({
  colab,
  accounts,
  destinations,
  animalNames,
  currentUser,
  onClose,
}: ColabDetailDialogProps): React.ReactElement {
  const [verifyAmount, setVerifyAmount] = useState<string>(colab.monto ? String(colab.monto) : '');
  const [verifyDonor, setVerifyDonor] = useState<string>(colab.donante || '');
  const [verifyAccountId, setVerifyAccountId] = useState<string>(accounts[0]?.id || '');
  const [registerIncome, setRegisterIncome] = useState<boolean>(true);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isNoApareceOpen, setIsNoApareceOpen] = useState<boolean>(false);
  const [noApareceNote, setNoApareceNote] = useState<string>('');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const estado = colab.estado || 'pendiente';
  const destinationName =
    destinations.find((destination) => destination.id === colab.destino)?.nombre || '';
  const animalName = colab.animalId ? animalNames.get(colab.animalId) : '';

  const handleVerify = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const amount = Math.abs(Number(verifyAmount) || 0);
    if (!amount) {
      handleToast({
        type: 'warning',
        title: 'Falta el monto',
        text: 'Ingresá el monto que figura en la cuenta.',
      });
      return;
    }

    setIsVerifying(true);
    try {
      let movementId = '';
      if (registerIncome && verifyAccountId) {
        const movementData: Omit<FinanceMovementType, 'id'> = {
          tipo: 'ingreso',
          monto: amount,
          fecha: colab.fecha || getTodayKeyUY(),
          concepto: `Colaboración${verifyDonor ? ` de ${verifyDonor}` : ''}`,
          cat: 'Donación',
          cuentaId: verifyAccountId,
          prov: verifyDonor,
          animalId: colab.animalId || '',
          comprobante: colab.fotos?.[0],
          pdfs: colab.pdfs || [],
          link: '',
          a: currentUser.id,
          aName: currentUser.name,
          t: Date.now(),
          colabId: colab.id,
        };
        movementId = `mov_${Date.now()}_${colab.id}`;
        await postFirestoreData<Omit<FinanceMovementType, 'id'>>({
          data: movementData,
          currentCollection: 'financeMovements',
          id: movementId,
        });
      }

      await createAuditLog({
        type: 'colab',
        action: 'update',
        entityId: colab.id,
        entityName: verifyDonor || 'Comprobante',
        modifiedBy: currentUser.id,
        modifiedByName: currentUser.name,
        changes: {
          before: { estado },
          after: { estado: 'verificado', monto: amount, donante: verifyDonor },
        },
      });

      await updateDoc(doc(db, 'colab', colab.id), {
        estado: 'verificado',
        vA: currentUser.id,
        vName: currentUser.name,
        vT: Date.now(),
        movId: movementId,
        monto: amount,
        donante: verifyDonor,
      });

      handleToast({
        type: 'success',
        title: movementId ? 'Verificado y registrado en Contabilidad' : 'Comprobante verificado',
        text: '',
      });
      onClose();
    } catch (error) {
      logger({
        level: 'error',
        code: 'VERIFY_COLAB_ERROR',
        message: 'Error verifying receipt:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo verificar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleNoAparece = async (): Promise<void> => {
    if (!currentUser) return;
    const note = noApareceNote.trim();
    if (!note) {
      handleToast({
        type: 'warning',
        title: 'Falta el comentario',
        text: 'Contale al equipo por qué no aparece.',
      });
      return;
    }
    setIsVerifying(true);
    try {
      await updateDoc(doc(db, 'colab', colab.id), {
        estado: 'noaparece',
        vA: currentUser.id,
        vName: currentUser.name,
        vT: Date.now(),
        vNota: note,
      });
      handleToast({ type: 'success', title: 'Marcado: no aparece', text: '' });
      onClose();
    } catch (error) {
      logger({
        level: 'error',
        code: 'NO_APARECE_COLAB_ERROR',
        message: 'Error marking receipt as missing:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleBackToPending = async (): Promise<void> => {
    setIsVerifying(true);
    try {
      await updateDoc(doc(db, 'colab', colab.id), {
        estado: 'pendiente',
        vA: '',
        vT: 0,
        vNota: '',
      });
      handleToast({ type: 'success', title: 'Volvió a “por verificar”', text: '' });
      onClose();
    } catch (error) {
      logger({
        level: 'error',
        code: 'COLAB_BACK_TO_PENDING_ERROR',
        message: 'Error resetting receipt:',
        data: error,
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDelete = async (): Promise<void> => {
    setIsDeleting(true);
    try {
      await deleteFirestoreData({ collection: 'colab', docId: colab.id });
      handleToast({ type: 'success', title: 'Comprobante borrado', text: '' });
      setIsConfirmingDelete(false);
      onClose();
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_COLAB_ERROR',
        message: 'Error deleting receipt:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo borrar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const facts = [
    ['Llegó a', destinationName],
    ['Donante', colab.donante],
    ['Fecha del pago', colab.fecha ? formatDateKey(colab.fecha) : ''],
    ['Para', animalName || ''],
    ['Nota', colab.nota],
    ['Subió', `${colab.aName || colab.a}, ${formatRelativeTime(colab.t)}`],
    ['Verificó', colab.vA ? `${colab.vName || colab.vA}, ${formatRelativeTime(colab.vT)}` : ''],
    ['Comentario', colab.vNota],
  ].filter(([, value]) => Boolean(value));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-extrabold ${COLAB_STATE_CLASSES[estado]}`}
        >
          {COLAB_STATE_LABELS[estado]}
        </span>
        {colab.monto ? (
          <span className="font-display text-2xl font-extrabold text-ink">
            {formatMoney(colab.monto)}
          </span>
        ) : null}
      </div>

      {(colab.fotos || []).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(colab.fotos || []).map((photo, index) => (
            <a
              key={`${photo.imgId}-${index}`}
              href={photo.imgUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <img
                src={photo.imgUrl}
                alt="Comprobante"
                className="h-24 w-24 rounded-2xl border-2 border-ink/10 object-cover"
              />
            </a>
          ))}
        </div>
      )}
      {(colab.pdfs || []).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(colab.pdfs || []).map((pdfItem, index) => (
            <a
              key={`${pdfItem.publicId}-${index}`}
              href={pdfItem.secureUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={ADMIN_SMALL_BUTTON}
            >
              Ver PDF {pdfItem.fileName}
            </a>
          ))}
        </div>
      )}

      <dl className="grid gap-2 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-paper p-3">
            <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
            <dd className="break-words text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      {estado === 'pendiente' && currentUser && (
        <div className="rounded-2xl border-2 border-ink/10 bg-paper p-3">
          {!isNoApareceOpen ? (
            <form onSubmit={(event) => void handleVerify(event)} className="flex flex-col gap-3">
              <h3 className="font-display text-lg font-extrabold text-ink">¿Está en la cuenta?</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="verify-amount" className={ADMIN_LABEL_CLASS}>
                    Monto ($)
                  </label>
                  <input
                    id="verify-amount"
                    type="number"
                    min="0"
                    step="any"
                    required
                    inputMode="decimal"
                    value={verifyAmount}
                    onChange={(event) => setVerifyAmount(event.target.value)}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="verify-donor" className={ADMIN_LABEL_CLASS}>
                    Donante
                  </label>
                  <input
                    id="verify-donor"
                    type="text"
                    value={verifyDonor}
                    onChange={(event) => setVerifyDonor(event.target.value)}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
              {accounts.length > 0 ? (
                <>
                  <div>
                    <label htmlFor="verify-account" className={ADMIN_LABEL_CLASS}>
                      ¿En qué cuenta entró?
                    </label>
                    <select
                      id="verify-account"
                      value={verifyAccountId}
                      onChange={(event) => setVerifyAccountId(event.target.value)}
                      className={ADMIN_SELECT_CLASS}
                    >
                      {accounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-ink">
                    <input
                      type="checkbox"
                      checked={registerIncome}
                      onChange={(event) => setRegisterIncome(event.target.checked)}
                      className="admin-checkbox"
                    />
                    Registrarlo también como ingreso en Contabilidad
                  </label>
                </>
              ) : (
                <p className="text-xs font-semibold text-ink/60">
                  Si cargás una cuenta en Contabilidad, al verificar se puede registrar el ingreso
                  solo.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={isVerifying} className={ADMIN_PRIMARY_BUTTON}>
                  {isVerifying ? 'Verificando…' : '👍 Verificado'}
                </button>
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => setIsNoApareceOpen(true)}
                  className={ADMIN_DANGER_BUTTON}
                >
                  No aparece en la cuenta
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <h3 className="font-display text-lg font-extrabold text-ink">
                No aparece en la cuenta
              </h3>
              <label htmlFor="no-aparece-note" className={ADMIN_LABEL_CLASS}>
                Comentario para el equipo
              </label>
              <textarea
                id="no-aparece-note"
                required
                rows={3}
                value={noApareceNote}
                onChange={(event) => setNoApareceNote(event.target.value)}
                placeholder="Ej.: revisé el BROU hasta el 14/12 y no figura"
                className={ADMIN_TEXTAREA_CLASS}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => void handleNoAparece()}
                  className={ADMIN_DANGER_BUTTON}
                >
                  {isVerifying ? 'Guardando…' : 'Marcar como no aparece'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsNoApareceOpen(false)}
                  className={ADMIN_GHOST_BUTTON}
                >
                  Volver
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {estado !== 'pendiente' && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isVerifying}
            onClick={() => void handleBackToPending()}
            className={ADMIN_GHOST_BUTTON}
          >
            Volver a “por verificar”
          </button>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t-2 border-ink/10 pt-4">
        <button
          type="button"
          onClick={() => setIsConfirmingDelete(true)}
          className={ADMIN_DANGER_BUTTON}
        >
          Borrar comprobante
        </button>
        <button type="button" onClick={onClose} className={ADMIN_GHOST_BUTTON}>
          Cerrar
        </button>
      </div>

      <ConfirmDialog
        isOpen={isConfirmingDelete}
        title="Borrar comprobante"
        message="¿Seguro que querés borrar este comprobante? Esta acción no se puede deshacer."
        confirmText={isDeleting ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setIsConfirmingDelete(false)}
      />
    </div>
  );
}

/**
 * Donation receipts page wrapper (finance-only guard).
 */
export default function ColaboracionesPage(): React.ReactElement {
  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <FinanceGuard>
        <ColaboracionesContent />
      </FinanceGuard>
    </ProtectedRoute>
  );
}

/**
 * Donation receipts page content (finance-only).
 */
function ColaboracionesContent(): React.ReactElement {
  const { currentUser, canAccessFinance } = useAuth();
  const [stateFilter, setStateFilter] = useState<string>('pendiente');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedColabId, setSelectedColabId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [isDestinationsOpen, setIsDestinationsOpen] = useState<boolean>(false);
  const [destinations, setDestinations] = useState<ColabDestination[]>([]);
  const [newDestinationName, setNewDestinationName] = useState<string>('');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(getTodayKeyUY());
  const [formDonor, setFormDonor] = useState<string>('');
  const [formDestination, setFormDestination] = useState<string>('');
  const [formAnimalId, setFormAnimalId] = useState<string>('');
  const [formNote, setFormNote] = useState<string>('');
  const [formPhotos, setFormPhotos] = useState<Img[]>([]);
  const [formPdfs, setFormPdfs] = useState<PdfMetadata[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const { items: colabs, loading } = useFirestoreCollection<ColabType>('colab', {
    orderByField: 't',
    orderDirection: 'desc',
    limitCount: 400,
  });
  const { items: accounts } = useFirestoreCollection<FinanceAccountType>('financeAccounts');
  const { items: animals } = useFirestoreCollection<Animal>('animals', { limitCount: 500 });
  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });

  const animalNames = useMemo(() => {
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

  useEffect(() => {
    let isActive = true;
    const loadConfig = async (): Promise<void> => {
      try {
        const config = await getFirestoreDocById<ColabConfigType>({
          currentCollection: 'config',
          id: 'colab',
          logNotFound: false,
        });
        if (!isActive) return;
        setDestinations(config?.destinos || []);
      } catch {
        if (isActive) setDestinations([]);
      }
    };
    void loadConfig();
    return () => {
      isActive = false;
    };
  }, []);

  const selectedColab = selectedColabId
    ? colabs.find((colab) => colab.id === selectedColabId) || null
    : null;

  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = { todas: colabs.length };
    const states = ['pendiente', 'verificado', 'noaparece'];
    states.forEach((state) => {
      counts[state] = colabs.filter((colab) => (colab.estado || 'pendiente') === state).length;
    });
    destinations.forEach((destination) => {
      counts[`d:${destination.id}`] = colabs.filter(
        (colab) => colab.destino === destination.id && (colab.estado || 'pendiente') === 'pendiente'
      ).length;
    });
    return counts;
  }, [colabs, destinations]);

  const filteredColabs = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return colabs
      .filter((colab) => {
        if (stateFilter === 'todas') return true;
        if (stateFilter.startsWith('d:')) {
          return (
            colab.destino === stateFilter.slice(2) && (colab.estado || 'pendiente') === 'pendiente'
          );
        }
        return (colab.estado || 'pendiente') === stateFilter;
      })
      .filter((colab) => {
        if (!queryText) return true;
        return [
          colab.donante,
          colab.nota,
          colab.monto,
          colab.aName,
          userNameByEmail.get(colab.a || ''),
        ]
          .join(' ')
          .toLowerCase()
          .includes(queryText);
      });
  }, [colabs, stateFilter, searchQuery, userNameByEmail]);

  const verifiedThisMonth = useMemo(() => {
    const currentMonth = getTodayKeyUY().slice(0, 7);
    return colabs
      .filter(
        (colab) =>
          colab.estado === 'verificado' && String(colab.fecha || '').slice(0, 7) === currentMonth
      )
      .reduce((total, colab) => total + Number(colab.monto || 0), 0);
  }, [colabs]);

  const openFormDialog = (): void => {
    setFormAmount('');
    setFormDate(getTodayKeyUY());
    setFormDonor('');
    setFormDestination(destinations[0]?.id || '');
    setFormAnimalId('');
    setFormNote('');
    setFormPhotos([]);
    setFormPdfs([]);
    setIsFormOpen(true);
  };

  const handleSaveDestinations = async (nextDestinations: ColabDestination[]): Promise<void> => {
    try {
      await postFirestoreData({
        data: { destinos: nextDestinations },
        currentCollection: 'config',
        id: 'colab',
      });
      setDestinations(nextDestinations);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_COLAB_DESTINATIONS_ERROR',
        message: 'Error saving destination accounts:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    }
  };

  const handleAddDestination = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const name = newDestinationName.trim().slice(0, 60);
    if (!name) return;
    const nextDestinations = [...destinations, { id: `d${Date.now().toString(36)}`, nombre: name }];
    await handleSaveDestinations(nextDestinations);
    setNewDestinationName('');
  };

  const handleRemoveDestination = async (destinationId: string): Promise<void> => {
    const nextDestinations = destinations.filter((destination) => destination.id !== destinationId);
    await handleSaveDestinations(nextDestinations);
  };

  const handleCreateColab = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    if (formPhotos.length === 0 && formPdfs.length === 0) {
      handleToast({
        type: 'warning',
        title: 'Falta el comprobante',
        text: 'Subí una foto, captura o PDF del comprobante.',
      });
      return;
    }
    if (destinations.length > 0 && !formDestination) {
      handleToast({
        type: 'warning',
        title: 'Falta la cuenta de destino',
        text: 'Elegí a qué cuenta llegó.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const colabId = generateId();
      await handlePromiseToast(
        postFirestoreData({
          data: {
            monto: Math.abs(Number(formAmount) || 0),
            fecha: formDate || getTodayKeyUY(),
            donante: formDonor.trim(),
            destino: formDestination,
            animalId: formAnimalId,
            nota: formNote.trim(),
            fotos: formPhotos,
            pdfs: formPdfs,
            estado: 'pendiente',
            t: Date.now(),
            a: currentUser.id,
            aName: currentUser.name,
          },
          currentCollection: 'colab',
          id: colabId,
        }),
        {
          messages: {
            pending: { title: 'Subiendo comprobante', text: 'Guardando…' },
            success: { title: 'Comprobante subido', text: 'Quedó pendiente de verificación.' },
            error: { title: 'Error', text: 'No se pudo subir el comprobante.' },
          },
        }
      );
      void notifyPlamEvent('colab', colabId);
      setIsFormOpen(false);
      setStateFilter('pendiente');
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_COLAB_ERROR',
        message: 'Error creating receipt:',
        data: error,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentUserBasic = currentUser ? { id: currentUser.id, name: currentUser.name } : null;

  return (
    <>
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="admin-eyebrow">Economía</p>
            <h1 className="admin-title mt-2">Colaboraciones</h1>
            <p className="admin-subtitle">
              Comprobantes de donaciones para verificar contra las cuentas de PLAM.
            </p>
          </div>
          {canAccessFinance && (
            <button type="button" onClick={openFormDialog} className={ADMIN_PRIMARY_BUTTON}>
              + Comprobante
            </button>
          )}
        </header>

        <div className="grid max-w-5xl gap-3 sm:grid-cols-2">
          <div className={`${ADMIN_PANEL_CLASS}`}>
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">
              Por verificar
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-ink">
              {filterCounts.pendiente || 0} comprobante
              {(filterCounts.pendiente || 0) === 1 ? '' : 's'}
            </p>
          </div>
          <div className={`${ADMIN_PANEL_CLASS}`}>
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">
              Verificado este mes
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-green-forest">
              {formatMoney(verifiedThisMonth)}
            </p>
          </div>
        </div>

        <div className="flex max-w-5xl flex-wrap gap-2">
          {[
            ['pendiente', 'Por verificar'],
            ...destinations.map(
              (destination) =>
                [`d:${destination.id}`, `Por verificar en ${destination.nombre}`] as [
                  string,
                  string,
                ]
            ),
            ['verificado', 'Verificadas'],
            ['noaparece', 'No aparecen'],
            ['todas', 'Todas'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStateFilter(key)}
              aria-pressed={stateFilter === key}
              className={`${ADMIN_CHIP_CLASS} ${
                stateFilter === key
                  ? 'border-green-forest bg-green-forest text-paper-light'
                  : 'border-ink/15 bg-paper-light text-ink'
              }`}
            >
              {label}
              <span className="opacity-70">{filterCounts[key] || 0}</span>
            </button>
          ))}
          {canAccessFinance && (
            <button
              type="button"
              onClick={() => setIsDestinationsOpen(true)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cuentas de destino
            </button>
          )}
        </div>

        <div className="max-w-5xl">
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar donante, monto o quién subió…"
            aria-label="Buscar colaboraciones"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        {loading ? (
          <Loader />
        ) : filteredColabs.length === 0 ? (
          <div className="admin-empty max-w-5xl">
            <p className="font-bold">
              {colabs.length
                ? 'No hay colaboraciones con ese filtro.'
                : 'Todavía no hay comprobantes.'}
            </p>
            <p className="text-xs">Tocá “+ Comprobante” para subir el primero.</p>
          </div>
        ) : (
          <section className="flex max-w-5xl flex-col gap-3">
            {filteredColabs.map((colab) => {
              const estado = colab.estado || 'pendiente';
              const firstPhoto = colab.fotos?.[0];
              const destinationName =
                destinations.find((destination) => destination.id === colab.destino)?.nombre || '';
              const animalName = colab.animalId ? animalNames.get(colab.animalId) : '';
              return (
                <button
                  key={colab.id}
                  type="button"
                  onClick={() => setSelectedColabId(colab.id)}
                  className={`${ADMIN_CARD_CLASS} flex w-full flex-col gap-3 text-left sm:flex-row sm:items-center`}
                >
                  {firstPhoto?.imgUrl ? (
                    <img
                      src={firstPhoto.imgUrl}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-paper font-display text-lg font-extrabold text-green-forest">
                      {(colab.pdfs || []).length > 0 ? 'PDF' : '$'}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-lg font-extrabold text-ink">
                      {colab.monto ? formatMoney(colab.monto) : 'Comprobante'}
                      {destinationName ? ` → ${destinationName}` : ''}
                    </span>
                    <span className="block text-xs font-semibold text-ink/55">
                      {colab.donante || 'Donante sin nombre'} · {formatDateKey(colab.fecha)}
                      {animalName ? ` · para ${animalName}` : ''}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${COLAB_STATE_CLASSES[estado]}`}
                      >
                        {COLAB_STATE_LABELS[estado]}
                      </span>
                      <span className="text-[11px] font-semibold text-ink/50">
                        Subió {colab.aName || userNameByEmail.get(colab.a) || colab.a} ·{' '}
                        {formatRelativeTime(colab.t)}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </section>
        )}
      </main>

      <AdminDialog
        isOpen={isFormOpen}
        title="Nuevo comprobante"
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={(event) => void handleCreateColab(event)} className="flex flex-col gap-4">
          <div>
            <span className={ADMIN_LABEL_CLASS}>Comprobante (foto o captura)</span>
            {formPhotos.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {formPhotos.map((photo, index) => (
                  <div key={`${photo.imgId}-${index}`} className="relative">
                    <img
                      src={photo.imgUrl}
                      alt="Comprobante"
                      className="h-20 w-20 rounded-2xl object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormPhotos((previous) =>
                          previous.filter((_, currentIndex) => currentIndex !== index)
                        )
                      }
                      className="mt-1 block w-full text-[10px] font-extrabold uppercase text-signal"
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
            )}
            <UploadImages
              onImagesAdd={(images) =>
                setFormPhotos((previous) => [...previous, ...images].slice(0, 4))
              }
              maxFiles={4}
              currentFolder="others"
            />
          </div>

          <div>
            <span className={ADMIN_LABEL_CLASS}>O comprobante en PDF</span>
            {formPdfs.length > 0 && (
              <ul className="mb-2 flex flex-col gap-1">
                {formPdfs.map((pdfItem, index) => (
                  <li
                    key={`${pdfItem.publicId}-${index}`}
                    className="flex items-center justify-between rounded-2xl bg-paper px-3 py-2 text-xs font-semibold"
                  >
                    <span className="truncate">{pdfItem.fileName}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormPdfs((previous) =>
                          previous.filter((_, currentIndex) => currentIndex !== index)
                        )
                      }
                      className="ml-2 text-[10px] font-extrabold uppercase text-signal"
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <UploadPdf
              onPdfsAdd={(pdfs) => setFormPdfs((previous) => [...previous, ...pdfs].slice(0, 2))}
              maxFiles={2}
            />
          </div>

          {destinations.length > 0 ? (
            <fieldset>
              <legend className={ADMIN_LABEL_CLASS}>¿A qué cuenta llegó? (obligatorio)</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {destinations.map((destination) => (
                  <label
                    key={destination.id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold ${
                      formDestination === destination.id
                        ? 'border-green-forest bg-green-forest text-paper-light'
                        : 'border-ink/15 bg-paper text-ink'
                    }`}
                  >
                    <input
                      type="radio"
                      name="colab-destination"
                      value={destination.id}
                      checked={formDestination === destination.id}
                      onChange={() => setFormDestination(destination.id)}
                      required
                      className="sr-only"
                    />
                    {destination.nombre}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="rounded-2xl bg-paper p-3 text-xs font-semibold text-ink/65">
              Todavía no hay cuentas de destino cargadas. Pedile a una administradora que las
              agregue en “Cuentas de destino”.
            </p>
          )}

          <details className="rounded-2xl border-2 border-ink/10 bg-paper p-3">
            <summary className="cursor-pointer text-sm font-extrabold text-ink">
              Más datos (opcional)
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="colab-amount" className={ADMIN_LABEL_CLASS}>
                    Monto ($)
                  </label>
                  <input
                    id="colab-amount"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={formAmount}
                    onChange={(event) => setFormAmount(event.target.value)}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="colab-date" className={ADMIN_LABEL_CLASS}>
                    Fecha del pago
                  </label>
                  <input
                    id="colab-date"
                    type="date"
                    max={getTodayKeyUY()}
                    value={formDate}
                    onChange={(event) => setFormDate(event.target.value)}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="colab-donor" className={ADMIN_LABEL_CLASS}>
                  ¿Quién donó?
                </label>
                <input
                  id="colab-donor"
                  type="text"
                  value={formDonor}
                  onChange={(event) => setFormDonor(event.target.value)}
                  placeholder="Nombre o usuario de Instagram"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="colab-animal" className={ADMIN_LABEL_CLASS}>
                  ¿Para algún animal en particular?
                </label>
                <select
                  id="colab-animal"
                  value={formAnimalId}
                  onChange={(event) => setFormAnimalId(event.target.value)}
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
                <label htmlFor="colab-note" className={ADMIN_LABEL_CLASS}>
                  Nota
                </label>
                <textarea
                  id="colab-note"
                  rows={2}
                  value={formNote}
                  onChange={(event) => setFormNote(event.target.value)}
                  placeholder="Ej.: donó para la castración de Tita"
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>
            </div>
          </details>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className={ADMIN_PRIMARY_BUTTON}>
              {isSubmitting ? 'Subiendo…' : 'Subir comprobante'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        isOpen={isDestinationsOpen}
        title="Cuentas de destino"
        onClose={() => setIsDestinationsOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink/65">
            Son las opciones que se eligen al subir un comprobante. Cuando tengan la cuenta de PLAM,
            dejá solo esa.
          </p>
          <div className="flex flex-col gap-2">
            {destinations.length === 0 ? (
              <p className="text-sm font-semibold text-ink/50">Todavía no hay ninguna.</p>
            ) : (
              destinations.map((destination) => (
                <div
                  key={destination.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-paper px-3 py-2"
                >
                  <span className="text-sm font-extrabold text-ink">{destination.nombre}</span>
                  <button
                    type="button"
                    onClick={() => void handleRemoveDestination(destination.id)}
                    className={ADMIN_SMALL_BUTTON}
                  >
                    Quitar
                  </button>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(event) => void handleAddDestination(event)}
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label htmlFor="new-destination" className={ADMIN_LABEL_CLASS}>
                Nueva cuenta
              </label>
              <input
                id="new-destination"
                type="text"
                required
                value={newDestinationName}
                onChange={(event) => setNewDestinationName(event.target.value)}
                placeholder="Ej.: BROU de PLAM"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <button type="submit" className={ADMIN_PRIMARY_BUTTON}>
              Agregar
            </button>
          </form>
        </div>
      </AdminDialog>

      <AdminDialog
        isOpen={selectedColab !== null}
        title={selectedColab?.monto ? formatMoney(selectedColab.monto) : 'Comprobante'}
        onClose={() => setSelectedColabId(null)}
      >
        {selectedColab && (
          <ColabDetailDialog
            key={selectedColab.id}
            colab={selectedColab}
            accounts={accounts}
            destinations={destinations}
            animalNames={animalNames}
            currentUser={currentUserBasic}
            onClose={() => setSelectedColabId(null)}
          />
        )}
      </AdminDialog>
    </>
  );
}
