'use client';

import { useEffect, useMemo, useState } from 'react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import Link from 'next/link';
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
import { postTransactionData } from '@/lib/firebase/dashboardAnalytics';
import { createAuditLog } from '@/lib/firebase/createAuditLog';
import { revalidateAnimalCache } from '@/lib/revalidateCache';
import { handleToast } from '@/lib/handleToast';
import generateId from '@/lib/generateId';
import { logger } from '@/lib/logger';
import { normalizeTotalCost } from '@/lib/animalTotalCost';
import { formatDateKey, formatMoney, getTodayKeyUY } from '@/lib/adminFormat';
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
  ADMIN_SECONDARY_BUTTON,
} from '@/lib/adminUi';
import type {
  Animal,
  AnimalTransactionType,
  FinanceAccountType,
  FinanceConfigType,
  FinanceMovementKind,
  FinanceMovementType,
  Img,
  PdfMetadata,
  PrivateInfoType,
  VetMovementType,
  VetType,
} from '@/types';
import VetsSection from './VetsSection';
import VaccinesSection from './VaccinesSection';

const PAYMENT_CATEGORIES = [
  'Veterinaria',
  'Castraciones',
  'Vacunas',
  'Medicamentos',
  'Alimento',
  'Pensionados',
  'Traslados',
  'Baños y peluquería',
  'Insumos',
  'Eventos y difusión',
  'Comisiones bancarias',
  'Otros gastos',
];

const INCOME_CATEGORIES = [
  'Donación',
  'Donación 3Impacto',
  'Evento o rifa',
  'Cuota de socia',
  'Otros ingresos',
];

interface MovementFormState {
  mode: 'create' | 'edit';
  tipo: FinanceMovementKind;
  movement?: FinanceMovementType;
}

function getMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString('es-UY', {
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Finance accounting page wrapper (finance-only guard).
 */
export default function ContabilidadPage(): React.ReactElement {
  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <FinanceGuard>
        <ContabilidadContent />
      </FinanceGuard>
    </ProtectedRoute>
  );
}

/**
 * Finance accounting page content (finance-only): accounts, balance, monthly KPIs,
 * category breakdown and income/expense movements.
 */
function ContabilidadContent(): React.ReactElement {
  const { currentUser } = useAuth();
  const currentMonth = getTodayKeyUY().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [isAccountsOpen, setIsAccountsOpen] = useState<boolean>(false);
  const [accountName, setAccountName] = useState<string>('');
  const [accountInitial, setAccountInitial] = useState<string>('');
  const [accountSince, setAccountSince] = useState<string>(getTodayKeyUY());
  const [accountCurrency, setAccountCurrency] = useState<'UYU' | 'USD'>('UYU');
  const [accountOnlyExpenses, setAccountOnlyExpenses] = useState<boolean>(false);
  const [isSavingAccount, setIsSavingAccount] = useState<boolean>(false);
  const [financeMode, setFinanceMode] = useState<'accounts' | 'vets' | 'vaccines'>('accounts');
  const [movementForm, setMovementForm] = useState<MovementFormState | null>(null);
  const [formAmount, setFormAmount] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(getTodayKeyUY());
  const [formConcept, setFormConcept] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>(PAYMENT_CATEGORIES[0]);
  const [formAccountId, setFormAccountId] = useState<string>('');
  const [formProvider, setFormProvider] = useState<string>('');
  const [formAnimalId, setFormAnimalId] = useState<string>('');
  const [formVetId, setFormVetId] = useState<string>('');
  const [formLink, setFormLink] = useState<string>('');
  const [formReceipt, setFormReceipt] = useState<Img | undefined>(undefined);
  const [formPdfs, setFormPdfs] = useState<PdfMetadata[]>([]);
  const [syncAnimalCost, setSyncAnimalCost] = useState<boolean>(true);
  const [isSavingMovement, setIsSavingMovement] = useState<boolean>(false);
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null);
  const [movementToDelete, setMovementToDelete] = useState<FinanceMovementType | null>(null);
  const [isDeletingMovement, setIsDeletingMovement] = useState<boolean>(false);
  const [driveUrl, setDriveUrl] = useState<string>('');
  const [isDriveOpen, setIsDriveOpen] = useState<boolean>(false);
  const [driveInput, setDriveInput] = useState<string>('');
  const [isSavingDrive, setIsSavingDrive] = useState<boolean>(false);

  const { items: accounts, loading: loadingAccounts } =
    useFirestoreCollection<FinanceAccountType>('financeAccounts');
  const { items: movements, loading: loadingMovements } =
    useFirestoreCollection<FinanceMovementType>('financeMovements', {
      orderByField: 'fecha',
      orderDirection: 'desc',
      limitCount: 1000,
    });
  const { items: animals } = useFirestoreCollection<Animal>('animals', {
    limitCount: 500,
  });
  const { items: vets } = useFirestoreCollection<VetType>('vets', { limitCount: 200 });
  const { items: vetMovements } = useFirestoreCollection<VetMovementType>('vetMovements', {
    limitCount: 2000,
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

  useEffect(() => {
    let isActive = true;
    const loadDriveConfig = async (): Promise<void> => {
      try {
        const config = await getFirestoreDocById<FinanceConfigType>({
          currentCollection: 'config',
          id: 'fin',
          logNotFound: false,
        });
        if (isActive) setDriveUrl(config?.drive || '');
      } catch {
        if (isActive) setDriveUrl('');
      }
    };
    void loadDriveConfig();
    return () => {
      isActive = false;
    };
  }, []);

  const accountBalance = (account: FinanceAccountType): number => {
    const movementTotal = movements
      .filter((movement) => movement.cuentaId === account.id)
      .reduce(
        (total, movement) =>
          total + (movement.tipo === 'ingreso' ? 1 : -1) * Number(movement.monto || 0),
        0
      );
    return Number(account.inicial || 0) + movementTotal;
  };

  const totalBalance = useMemo(
    () =>
      accounts
        .filter((account) => account.moneda !== 'USD' && !account.soloEgresos)
        .reduce((total, account) => {
          const movementTotal = movements
            .filter((movement) => movement.cuentaId === account.id)
            .reduce(
              (sum, movement) =>
                sum + (movement.tipo === 'ingreso' ? 1 : -1) * Number(movement.monto || 0),
              0
            );
          return total + Number(account.inicial || 0) + movementTotal;
        }, 0),
    [accounts, movements]
  );

  const orderedAccounts = useMemo(
    () =>
      [...accounts].sort(
        (firstAccount, secondAccount) =>
          (firstAccount.orden || 99) - (secondAccount.orden || 99) ||
          String(firstAccount.nombre || '').localeCompare(String(secondAccount.nombre || ''))
      ),
    [accounts]
  );

  const accountMonthExpenses = (accountId: string): number =>
    movements
      .filter(
        (movement) =>
          movement.cuentaId === accountId &&
          movement.tipo === 'pago' &&
          String(movement.fecha || '').slice(0, 7) === selectedMonth
      )
      .reduce((total, movement) => total + Number(movement.monto || 0), 0);

  const accountDisplayValue = (account: FinanceAccountType): string => {
    if (account.moneda === 'USD') {
      const dollars = Math.round(Number(accountBalance(account)) * 100) / 100;
      return `U$S ${dollars.toLocaleString('es-UY')}`;
    }
    if (account.soloEgresos)
      return `gastó ${formatMoney(accountMonthExpenses(account.id))} en el mes`;
    return formatMoney(accountBalance(account));
  };

  const usdAccountIds = useMemo(
    () =>
      new Set(accounts.filter((account) => account.moneda === 'USD').map((account) => account.id)),
    [accounts]
  );

  const months = useMemo(() => {
    const monthSet = new Set<string>([currentMonth]);
    movements.forEach((movement) => {
      if (movement.fecha) monthSet.add(String(movement.fecha).slice(0, 7));
    });
    return [...monthSet].filter(Boolean).sort().reverse();
  }, [movements, currentMonth]);

  const monthMovements = useMemo(
    () =>
      movements.filter(
        (movement) =>
          String(movement.fecha || '').slice(0, 7) === selectedMonth &&
          !usdAccountIds.has(movement.cuentaId)
      ),
    [movements, selectedMonth, usdAccountIds]
  );

  const monthIncome = monthMovements
    .filter((movement) => movement.tipo === 'ingreso')
    .reduce((total, movement) => total + Number(movement.monto || 0), 0);
  const monthExpenses = monthMovements
    .filter((movement) => movement.tipo === 'pago')
    .reduce((total, movement) => total + Number(movement.monto || 0), 0);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    monthMovements
      .filter((movement) => movement.tipo === 'pago')
      .forEach((movement) => {
        totals.set(
          movement.cat || 'Otros gastos',
          (totals.get(movement.cat || 'Otros gastos') || 0) + Number(movement.monto || 0)
        );
      });
    const entries = [...totals.entries()].sort(
      (firstEntry, secondEntry) => secondEntry[1] - firstEntry[1]
    );
    const maxValue = entries.length ? entries[0][1] : 1;
    return entries.map(([category, amount]) => ({
      category,
      amount,
      percentage: Math.max(3, Math.round((amount / maxValue) * 100)),
    }));
  }, [monthMovements]);

  const selectedMovement = selectedMovementId
    ? movements.find((movement) => movement.id === selectedMovementId) || null
    : null;

  const resetMovementForm = (): void => {
    setFormAmount('');
    setFormDate(getTodayKeyUY());
    setFormConcept('');
    setFormCategory(PAYMENT_CATEGORIES[0]);
    setFormAccountId(accounts[0]?.id || '');
    setFormProvider('');
    setFormAnimalId('');
    setFormVetId('');
    setFormLink('');
    setFormReceipt(undefined);
    setFormPdfs([]);
    setSyncAnimalCost(true);
  };

  const openNewMovement = (tipo: FinanceMovementKind): void => {
    if (accounts.length === 0) {
      handleToast({
        type: 'warning',
        title: 'Primero cargá una cuenta',
        text: 'Necesitás una cuenta (banco o caja) para registrar movimientos.',
      });
      setIsAccountsOpen(true);
      return;
    }
    resetMovementForm();
    setFormCategory(tipo === 'pago' ? PAYMENT_CATEGORIES[0] : INCOME_CATEGORIES[0]);
    setFormAccountId(accounts[0]?.id || '');
    setMovementForm({ mode: 'create', tipo });
  };

  const openEditMovement = (movement: FinanceMovementType): void => {
    setFormAmount(String(movement.monto ?? ''));
    setFormDate(movement.fecha || getTodayKeyUY());
    setFormConcept(movement.concepto || '');
    setFormCategory(movement.cat || 'Otros gastos');
    setFormAccountId(movement.cuentaId || accounts[0]?.id || '');
    setFormProvider(movement.prov || '');
    setFormAnimalId(movement.animalId || '');
    setFormVetId(movement.vet || '');
    setFormLink(movement.link || '');
    setFormReceipt(movement.comprobante);
    setFormPdfs(movement.pdfs || []);
    setSyncAnimalCost(false);
    setSelectedMovementId(null);
    setMovementForm({ mode: 'edit', tipo: movement.tipo, movement });
  };

  const handleSaveAccount = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const name = accountName.trim();
    if (!name) {
      handleToast({
        type: 'warning',
        title: 'Falta el nombre de la cuenta',
        text: 'Ej.: BROU caja de ahorro, Caja chica, Mercado Pago.',
      });
      return;
    }
    setIsSavingAccount(true);
    try {
      await postFirestoreData({
        data: {
          nombre: name,
          inicial: Number(accountInitial) || 0,
          desde: accountSince || getTodayKeyUY(),
          moneda: accountCurrency,
          soloEgresos: accountOnlyExpenses,
          orden: accounts.length + 1,
          a: currentUser.id,
          t: Date.now(),
        },
        currentCollection: 'financeAccounts',
        id: generateId(),
      });
      handleToast({ type: 'success', title: 'Cuenta agregada', text: '' });
      setAccountName('');
      setAccountInitial('');
      setAccountSince(getTodayKeyUY());
      setAccountCurrency('UYU');
      setAccountOnlyExpenses(false);
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_FINANCE_ACCOUNT_ERROR',
        message: 'Error creating finance account:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo agregar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleSaveMovement = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!movementForm || !currentUser) return;
    const amount = Math.abs(Number(formAmount) || 0);
    if (!amount) {
      handleToast({ type: 'warning', title: 'Falta el monto', text: 'Ingresá un monto.' });
      return;
    }
    if (!formAccountId) {
      handleToast({ type: 'warning', title: 'Falta la cuenta', text: 'Elegí una cuenta.' });
      return;
    }
    const safeLink = /^https:\/\//.test(formLink.trim()) ? formLink.trim() : '';
    const editingMovement = movementForm.mode === 'edit' ? movementForm.movement : undefined;
    const data: Omit<FinanceMovementType, 'id'> = {
      tipo: movementForm.tipo,
      monto: amount,
      fecha: formDate || getTodayKeyUY(),
      concepto: formConcept.trim(),
      cat: formCategory,
      cuentaId: formAccountId,
      prov: formProvider.trim(),
      animalId: formAnimalId,
      vet: formVetId,
      comprobante: formReceipt,
      pdfs: formPdfs,
      link: safeLink,
      a: editingMovement?.a || currentUser.id,
      aName: editingMovement?.aName || currentUser.name,
      t: editingMovement?.t || Date.now(),
      ...(editingMovement?.colabId ? { colabId: editingMovement.colabId } : {}),
      ...(editingMovement?.transactionId ? { transactionId: editingMovement.transactionId } : {}),
    };

    setIsSavingMovement(true);
    const movementId = editingMovement?.id || generateId();
    try {
      if (movementForm.mode === 'edit' && movementForm.movement) {
        await postFirestoreData({
          data,
          currentCollection: 'financeMovements',
          id: movementId,
        });
        handleToast({ type: 'success', title: 'Movimiento actualizado', text: '' });
      } else {
        let transactionId = '';
        const shouldSyncAnimal =
          movementForm.tipo === 'pago' && Boolean(formAnimalId) && syncAnimalCost;
        if (shouldSyncAnimal) {
          const animal = animals.find((item) => item.id === formAnimalId);
          if (animal) {
            const privateInfo = await getFirestoreDocById<PrivateInfoType>({
              currentCollection: 'animalPrivateInfo',
              id: animal.id,
              logNotFound: false,
            });
            const previousCost =
              normalizeTotalCost(privateInfo?.totalCost ?? animal.totalCost) ?? 0;
            const newTotalCost = previousCost + amount;
            const now = Date.now();
            const transaction: AnimalTransactionType = {
              id: animal.id,
              name: animal.name || '',
              img: animal.images?.[0],
              transactionType: 'medical',
              transactionNote: `[Contabilidad] ${formConcept.trim() || formCategory}${formProvider.trim() ? ` — ${formProvider.trim()}` : ''}`,
              date: now,
              modifiedBy: currentUser.id,
              since: now,
              cost: amount,
              changes: {
                before: { totalCost: previousCost },
                after: {
                  totalCost: newTotalCost,
                  notes: [
                    `[Contabilidad] ${formConcept.trim() || formCategory}${formProvider.trim() ? ` — ${formProvider.trim()}` : ''}`,
                  ],
                },
              },
            };
            transactionId = await postTransactionData({ data: transaction });
            await updateDoc(doc(db, 'animals', animal.id), { totalCost: newTotalCost });
            if (privateInfo) {
              const updatedNotes = [
                ...(privateInfo.notes || []),
                `[Contabilidad] ${formConcept.trim() || formCategory}${formProvider.trim() ? ` — ${formProvider.trim()}` : ''}`,
              ];
              await updateDoc(doc(db, 'animalPrivateInfo', animal.id), {
                totalCost: newTotalCost,
                notes: updatedNotes,
              });
            }
            await revalidateAnimalCache(animal.id);
          }
        }

        await postFirestoreData({
          data: {
            ...data,
            ...(transactionId ? { transactionId } : {}),
          },
          currentCollection: 'financeMovements',
          id: movementId,
        });
        setSelectedMonth((formDate || getTodayKeyUY()).slice(0, 7));
        handleToast({
          type: 'success',
          title: movementForm.tipo === 'pago' ? 'Pago registrado' : 'Ingreso registrado',
          text: '',
        });
      }

      const linkedVetMovement = vetMovements.find(
        (vetMovement) => vetMovement.movId === movementId
      );
      if (movementForm.tipo === 'pago' && formVetId) {
        if (linkedVetMovement) {
          await updateDoc(doc(db, 'vetMovements', linkedVetMovement.id), {
            vet: formVetId,
            monto: amount,
            fecha: data.fecha,
            detalle: data.concepto || '',
            animalId: formAnimalId,
            movId: movementId,
            desdeMov: linkedVetMovement.desdeMov ?? true,
          });
        } else {
          await postFirestoreData({
            data: {
              vet: formVetId,
              tipo: 'pago',
              monto: amount,
              fecha: data.fecha,
              detalle: data.concepto || '',
              animalId: formAnimalId,
              resp: '',
              movId: movementId,
              desdeMov: true,
              a: currentUser.id,
              aName: currentUser.name,
              t: Date.now(),
            },
            currentCollection: 'vetMovements',
            id: generateId(),
          });
        }
      } else if (linkedVetMovement) {
        if (linkedVetMovement.desdeMov) {
          await deleteFirestoreData({ collection: 'vetMovements', docId: linkedVetMovement.id });
        } else {
          await updateDoc(doc(db, 'vetMovements', linkedVetMovement.id), { movId: '' });
        }
      }
      setMovementForm(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_FINANCE_MOVEMENT_ERROR',
        message: 'Error saving finance movement:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSavingMovement(false);
    }
  };

  const handleDeleteMovement = async (): Promise<void> => {
    if (!movementToDelete || !currentUser) return;
    setIsDeletingMovement(true);
    try {
      await createAuditLog({
        type: 'finance',
        action: 'delete',
        entityId: movementToDelete.id,
        entityName: movementToDelete.concepto || movementToDelete.cat,
        modifiedBy: currentUser.id,
        modifiedByName: currentUser.name,
        changes: {
          before: {
            tipo: movementToDelete.tipo,
            monto: movementToDelete.monto,
            fecha: movementToDelete.fecha,
            cat: movementToDelete.cat,
            cuentaId: movementToDelete.cuentaId,
          },
        },
      });
      const linkedVetMovement = vetMovements.find(
        (vetMovement) => vetMovement.movId === movementToDelete.id
      );
      if (linkedVetMovement) {
        if (linkedVetMovement.desdeMov) {
          await deleteDoc(doc(db, 'vetMovements', linkedVetMovement.id)).catch(() => {});
        } else {
          await updateDoc(doc(db, 'vetMovements', linkedVetMovement.id), {
            movId: '',
          }).catch(() => {});
        }
      }
      await deleteFirestoreData({
        collection: 'financeMovements',
        docId: movementToDelete.id,
      });
      handleToast({ type: 'success', title: 'Movimiento borrado', text: '' });
      setMovementToDelete(null);
      setSelectedMovementId(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_FINANCE_MOVEMENT_ERROR',
        message: 'Error deleting finance movement:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo borrar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsDeletingMovement(false);
    }
  };

  const handleSaveDrive = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const trimmed = driveInput.trim();
    if (trimmed && !/^https:\/\//.test(trimmed)) {
      handleToast({
        type: 'warning',
        title: 'Link inválido',
        text: 'Pegá un link que empiece con https://',
      });
      return;
    }
    setIsSavingDrive(true);
    try {
      await postFirestoreData({
        data: { drive: trimmed },
        currentCollection: 'config',
        id: 'fin',
      });
      setDriveUrl(trimmed);
      handleToast({ type: 'success', title: 'Drive actualizado', text: '' });
      setIsDriveOpen(false);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_FINANCE_DRIVE_ERROR',
        message: 'Error saving drive link:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSavingDrive(false);
    }
  };

  if (loadingAccounts || loadingMovements) {
    return (
      <div className="admin-page">
        <Loader />
      </div>
    );
  }

  const categoryOptions = movementForm?.tipo === 'ingreso' ? INCOME_CATEGORIES : PAYMENT_CATEGORIES;

  return (
    <>
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="admin-eyebrow">Economía</p>
            <h1 className="admin-title mt-2">Contabilidad</h1>
            <p className="admin-subtitle">
              Saldos de las cuentas, ingresos, gastos y movimientos del mes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {financeMode === 'accounts' && (
              <>
                <button
                  type="button"
                  onClick={() => openNewMovement('pago')}
                  className={ADMIN_SECONDARY_BUTTON}
                >
                  + Pago
                </button>
                <button
                  type="button"
                  onClick={() => openNewMovement('ingreso')}
                  className={ADMIN_PRIMARY_BUTTON}
                >
                  + Ingreso
                </button>
              </>
            )}
          </div>
        </header>

        <div className="admin-toolbar max-w-5xl">
          {(
            [
              ['accounts', '💰 Cuentas'],
              ['vets', '🩺 Veterinarias'],
              ['vaccines', '💉 Vacunas'],
            ] as Array<[typeof financeMode, string]>
          ).map(([modeKey, label]) => (
            <button
              key={modeKey}
              type="button"
              onClick={() => setFinanceMode(modeKey)}
              aria-pressed={financeMode === modeKey}
              className={`${ADMIN_CHIP_CLASS} ${
                financeMode === modeKey
                  ? 'border-green-forest bg-green-forest text-paper-light'
                  : 'border-transparent bg-transparent text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {financeMode === 'vets' ? (
          <VetsSection accounts={accounts} accountMovements={movements} />
        ) : financeMode === 'vaccines' ? (
          <VaccinesSection />
        ) : (
          <>
            <section className="max-w-5xl rounded-sticker-lg border-4 border-paper-light bg-green-forest p-5 text-paper-light shadow-sticker">
              <p className="text-xs font-extrabold uppercase tracking-wide text-paper-light/75">
                Dinero disponible
              </p>
              <p className="mt-1 font-display text-4xl font-extrabold">
                {formatMoney(totalBalance)}
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {orderedAccounts.length === 0 ? (
                  <p className="rounded-2xl bg-paper-light/10 px-3 py-2 text-sm font-semibold">
                    Cargá una cuenta para empezar.
                  </p>
                ) : (
                  orderedAccounts.map((account) => (
                    <div
                      key={account.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-paper-light/10 px-3 py-2 text-sm font-extrabold"
                    >
                      <span>{account.nombre}</span>
                      <span>{accountDisplayValue(account)}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setIsAccountsOpen(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-paper-light/40 bg-paper-light/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-paper-light transition-colors hover:bg-paper-light/20"
                >
                  Cuentas
                </button>
                {driveUrl && (
                  <a
                    href={driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-paper-light/40 bg-paper-light/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-paper-light transition-colors hover:bg-paper-light/20"
                  >
                    Abrir Drive ↗
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDriveInput(driveUrl);
                    setIsDriveOpen(true);
                  }}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-paper-light/40 bg-paper-light/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-paper-light transition-colors hover:bg-paper-light/20"
                >
                  {driveUrl ? 'Cambiar Drive' : 'Vincular Drive'}
                </button>
              </div>
            </section>

            <section className="flex max-w-5xl flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-48">
                  <label htmlFor="finance-month" className={ADMIN_LABEL_CLASS}>
                    Mes
                  </label>
                  <select
                    id="finance-month"
                    value={selectedMonth}
                    onChange={(event) => setSelectedMonth(event.target.value)}
                    className={ADMIN_SELECT_CLASS}
                  >
                    {months.map((monthKey) => (
                      <option key={monthKey} value={monthKey}>
                        {getMonthLabel(monthKey)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className={ADMIN_PANEL_CLASS}>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">
                    Entró
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-green-forest">
                    {formatMoney(monthIncome)}
                  </p>
                </div>
                <div className={ADMIN_PANEL_CLASS}>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">
                    Se pagó
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-signal">
                    {formatMoney(monthExpenses)}
                  </p>
                </div>
              </div>

              {categoryBreakdown.length > 0 && (
                <div className={ADMIN_PANEL_CLASS}>
                  <h2 className="font-display text-lg font-extrabold text-ink">En qué se gastó</h2>
                  <div className="mt-3 flex flex-col gap-2">
                    {categoryBreakdown.map((entry) => (
                      <div
                        key={entry.category}
                        className="grid grid-cols-[8rem_1fr_auto] items-center gap-2 text-xs font-bold"
                      >
                        <span className="truncate text-ink/75">{entry.category}</span>
                        <span className="h-3 overflow-hidden rounded-full bg-paper">
                          <span
                            className="block h-full rounded-full bg-signal"
                            style={{ width: `${entry.percentage}%` }}
                          />
                        </span>
                        <span className="text-ink">{formatMoney(entry.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <h2 className="font-display text-xl font-extrabold text-ink">Movimientos del mes</h2>
              {monthMovements.length === 0 ? (
                <div className="admin-empty">
                  <p className="font-bold">Sin movimientos este mes.</p>
                  <p className="text-xs">Cargá un ingreso o un pago con los botones de arriba.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {monthMovements.map((movement) => {
                    const accountName =
                      accounts.find((account) => account.id === movement.cuentaId)?.nombre ||
                      'Sin cuenta';
                    return (
                      <button
                        key={movement.id}
                        type="button"
                        onClick={() => setSelectedMovementId(movement.id)}
                        className={`${ADMIN_CARD_CLASS} flex w-full flex-col gap-2 text-left sm:flex-row sm:items-center sm:justify-between`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-display text-base font-extrabold text-ink">
                            {movement.concepto || movement.cat}
                          </span>
                          <span className="block text-xs font-semibold text-ink/55">
                            {formatDateKey(movement.fecha)} · {movement.cat}
                            {movement.prov ? ` · ${movement.prov}` : ''} · {accountName}
                            {movement.comprobante || (movement.pdfs || []).length > 0
                              ? ' · 📎'
                              : ''}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 font-display text-lg font-extrabold ${
                            movement.tipo === 'ingreso' ? 'text-green-forest' : 'text-signal'
                          }`}
                        >
                          {movement.tipo === 'ingreso' ? '+' : '−'} {formatMoney(movement.monto)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <AdminDialog isOpen={isAccountsOpen} title="Cuentas" onClose={() => setIsAccountsOpen(false)}>
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink/65">
            El saldo de cada cuenta = saldo inicial + ingresos − pagos cargados desde esa fecha.
          </p>
          <div className="flex flex-col gap-2">
            {orderedAccounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-paper px-3 py-2"
              >
                <span className="text-sm font-extrabold text-ink">
                  {account.nombre}
                  {account.moneda === 'USD' ? ' (USD)' : ''}
                  {account.soloEgresos ? ' (solo gastos)' : ''}
                  <span className="block text-[11px] font-semibold text-ink/55">
                    Inicial {formatMoney(account.inicial)} al {formatDateKey(account.desde)}
                  </span>
                </span>
                <span className="font-display text-lg font-extrabold text-ink">
                  {accountDisplayValue(account)}
                </span>
              </div>
            ))}
          </div>
          <form
            onSubmit={(event) => void handleSaveAccount(event)}
            className="flex flex-col gap-3 rounded-2xl border-2 border-ink/10 bg-paper p-3"
          >
            <h3 className="font-display text-lg font-extrabold text-ink">Agregar cuenta</h3>
            <div>
              <label htmlFor="account-name" className={ADMIN_LABEL_CLASS}>
                Nombre
              </label>
              <input
                id="account-name"
                type="text"
                required
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                placeholder="Ej.: BROU caja de ahorro, Caja chica, Mercado Pago"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="account-initial" className={ADMIN_LABEL_CLASS}>
                  Saldo inicial ($)
                </label>
                <input
                  id="account-initial"
                  type="number"
                  step="any"
                  required
                  inputMode="decimal"
                  value={accountInitial}
                  onChange={(event) => setAccountInitial(event.target.value)}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="account-since" className={ADMIN_LABEL_CLASS}>
                  A la fecha
                </label>
                <input
                  id="account-since"
                  type="date"
                  value={accountSince}
                  onChange={(event) => setAccountSince(event.target.value)}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="account-currency" className={ADMIN_LABEL_CLASS}>
                  Moneda
                </label>
                <select
                  id="account-currency"
                  value={accountCurrency}
                  onChange={(event) => setAccountCurrency(event.target.value as 'UYU' | 'USD')}
                  className={ADMIN_SELECT_CLASS}
                >
                  <option value="UYU">Pesos (UYU)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 self-end text-sm font-extrabold text-ink">
                <input
                  type="checkbox"
                  checked={accountOnlyExpenses}
                  onChange={(event) => setAccountOnlyExpenses(event.target.checked)}
                  className="admin-checkbox"
                />
                Solo registra gastos
              </label>
            </div>
            <button type="submit" disabled={isSavingAccount} className={ADMIN_PRIMARY_BUTTON}>
              {isSavingAccount ? 'Agregando…' : 'Agregar cuenta'}
            </button>
          </form>
        </div>
      </AdminDialog>

      <AdminDialog
        isOpen={movementForm !== null}
        title={
          movementForm?.mode === 'edit'
            ? 'Editar movimiento'
            : movementForm?.tipo === 'pago'
              ? 'Nuevo pago'
              : 'Nuevo ingreso'
        }
        onClose={() => setMovementForm(null)}
      >
        {movementForm && (
          <form
            onSubmit={(event) => void handleSaveMovement(event)}
            className="flex flex-col gap-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="movement-amount" className={ADMIN_LABEL_CLASS}>
                  Monto ($)
                </label>
                <input
                  id="movement-amount"
                  type="number"
                  min="0"
                  step="any"
                  required
                  inputMode="decimal"
                  value={formAmount}
                  onChange={(event) => setFormAmount(event.target.value)}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="movement-date" className={ADMIN_LABEL_CLASS}>
                  Fecha
                </label>
                <input
                  id="movement-date"
                  type="date"
                  required
                  value={formDate}
                  onChange={(event) => setFormDate(event.target.value)}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label htmlFor="movement-concept" className={ADMIN_LABEL_CLASS}>
                Concepto
              </label>
              <input
                id="movement-concept"
                type="text"
                value={formConcept}
                onChange={(event) => setFormConcept(event.target.value)}
                placeholder={
                  movementForm.tipo === 'pago' ? 'Ej.: Castración de Lola' : 'Ej.: Donación de Ana'
                }
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="movement-category" className={ADMIN_LABEL_CLASS}>
                  Categoría
                </label>
                <select
                  id="movement-category"
                  value={formCategory}
                  onChange={(event) => setFormCategory(event.target.value)}
                  className={ADMIN_SELECT_CLASS}
                >
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="movement-account" className={ADMIN_LABEL_CLASS}>
                  Cuenta
                </label>
                <select
                  id="movement-account"
                  value={formAccountId}
                  onChange={(event) => setFormAccountId(event.target.value)}
                  className={ADMIN_SELECT_CLASS}
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="movement-provider" className={ADMIN_LABEL_CLASS}>
                {movementForm.tipo === 'pago' ? 'Veterinaria o proveedor' : 'Quién donó o de dónde'}
              </label>
              <input
                id="movement-provider"
                type="text"
                value={formProvider}
                onChange={(event) => setFormProvider(event.target.value)}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="movement-animal" className={ADMIN_LABEL_CLASS}>
                ¿Para qué animal? (opcional)
              </label>
              <select
                id="movement-animal"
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
            {movementForm.tipo === 'pago' && vets.length > 0 && (
              <div>
                <label htmlFor="movement-vet" className={ADMIN_LABEL_CLASS}>
                  ¿Es un pago a una veterinaria?
                </label>
                <select
                  id="movement-vet"
                  value={formVetId}
                  onChange={(event) => setFormVetId(event.target.value)}
                  className={ADMIN_SELECT_CLASS}
                >
                  <option value="">No</option>
                  {[...vets]
                    .sort((firstVet, secondVet) => (firstVet.orden || 99) - (secondVet.orden || 99))
                    .map((vet) => (
                      <option key={vet.id} value={vet.id}>
                        {vet.nombre}
                      </option>
                    ))}
                </select>
              </div>
            )}
            {movementForm.mode === 'create' && movementForm.tipo === 'pago' && formAnimalId && (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-ink">
                <input
                  type="checkbox"
                  checked={syncAnimalCost}
                  onChange={(event) => setSyncAnimalCost(event.target.checked)}
                  className="admin-checkbox"
                />
                Registrar también como costo en la ficha del animal
              </label>
            )}

            <div>
              <span className={ADMIN_LABEL_CLASS}>Comprobante (foto o captura)</span>
              {formReceipt?.imgUrl && (
                <div className="mb-2 flex items-center gap-3">
                  <img
                    src={formReceipt.imgUrl}
                    alt="Comprobante"
                    className="h-20 w-20 rounded-2xl object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFormReceipt(undefined)}
                    className={ADMIN_SMALL_BUTTON}
                  >
                    Quitar
                  </button>
                </div>
              )}
              <UploadImages
                onImagesAdd={(images) => {
                  if (images[0]) setFormReceipt(images[0]);
                }}
                maxFiles={1}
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
                onPdfsAdd={(pdfs) => setFormPdfs((previous) => [...previous, ...pdfs].slice(0, 1))}
                maxFiles={1}
              />
            </div>
            <div>
              <label htmlFor="movement-link" className={ADMIN_LABEL_CLASS}>
                Link al comprobante en Drive (opcional)
              </label>
              <input
                id="movement-link"
                type="url"
                value={formLink}
                onChange={(event) => setFormLink(event.target.value)}
                placeholder="https://drive.google.com/…"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovementForm(null)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button type="submit" disabled={isSavingMovement} className={ADMIN_PRIMARY_BUTTON}>
                {isSavingMovement ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={selectedMovement !== null}
        title={
          selectedMovement
            ? `${selectedMovement.tipo === 'ingreso' ? '+' : '−'} ${formatMoney(selectedMovement.monto)}`
            : 'Movimiento'
        }
        onClose={() => setSelectedMovementId(null)}
      >
        {selectedMovement && (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-2 sm:grid-cols-2">
              {[
                ['Concepto', selectedMovement.concepto],
                ['Fecha', formatDateKey(selectedMovement.fecha)],
                ['Categoría', selectedMovement.cat],
                [selectedMovement.tipo === 'pago' ? 'Proveedor' : 'Origen', selectedMovement.prov],
                [
                  'Cuenta',
                  accounts.find((account) => account.id === selectedMovement.cuentaId)?.nombre,
                ],
                [
                  'Veterinaria',
                  selectedMovement.vet
                    ? vets.find((vet) => vet.id === selectedMovement.vet)?.nombre
                    : '',
                ],
                [
                  'Animal',
                  selectedMovement.animalId ? animalNameById.get(selectedMovement.animalId) : '',
                ],
              ]
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-paper p-3">
                    <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
                    <dd className="text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
            </dl>
            {selectedMovement.comprobante?.imgUrl && (
              <a
                href={selectedMovement.comprobante.imgUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img
                  src={selectedMovement.comprobante.imgUrl}
                  alt="Comprobante"
                  className="max-h-48 rounded-2xl object-cover"
                />
              </a>
            )}
            {(selectedMovement.pdfs || []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(selectedMovement.pdfs || []).map((pdfItem, index) => (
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
            {selectedMovement.animalId && (
              <Link
                href={`/plam-admin/animales/${selectedMovement.animalId}`}
                prefetch={false}
                className={ADMIN_SMALL_BUTTON}
              >
                Ver ficha del animal
              </Link>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t-2 border-ink/10 pt-4">
              <button
                type="button"
                onClick={() => openEditMovement(selectedMovement)}
                className={ADMIN_GHOST_BUTTON}
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => setMovementToDelete(selectedMovement)}
                className={ADMIN_DANGER_BUTTON}
              >
                Borrar
              </button>
              <button
                type="button"
                onClick={() => setSelectedMovementId(null)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={isDriveOpen}
        title="Carpeta de Drive"
        onClose={() => setIsDriveOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveDrive(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="finance-drive" className={ADMIN_LABEL_CLASS}>
              Link de la carpeta de administración
            </label>
            <input
              id="finance-drive"
              type="url"
              value={driveInput}
              onChange={(event) => setDriveInput(event.target.value)}
              placeholder="https://drive.google.com/drive/folders/…"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsDriveOpen(false)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSavingDrive} className={ADMIN_PRIMARY_BUTTON}>
              {isSavingDrive ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <ConfirmDialog
        isOpen={movementToDelete !== null}
        title="Borrar movimiento"
        message={`¿Seguro que querés borrar “${movementToDelete?.concepto || movementToDelete?.cat}” de ${formatMoney(movementToDelete?.monto)}? El saldo de la cuenta se va a recalcular.`}
        confirmText={isDeletingMovement ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDeleteMovement()}
        onCancel={() => setMovementToDelete(null)}
      />
    </>
  );
}
