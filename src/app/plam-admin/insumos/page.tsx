'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import ProtectedRoute from '@/components/ProtectedRoute';
import Loader from '@/components/Loader';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import UploadImages from '@/elements/UploadImage';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { postTransactionData } from '@/lib/firebase/dashboardAnalytics';
import { handleToast } from '@/lib/handleToast';
import { logger } from '@/lib/logger';
import { formatDateKey, formatRelativeTime } from '@/lib/adminFormat';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CHIP_CLASS,
  ADMIN_DANGER_BUTTON,
  ADMIN_GHOST_BUTTON,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SELECT_CLASS,
  ADMIN_SMALL_BUTTON,
  ADMIN_TEXTAREA_CLASS,
} from '@/lib/adminUi';
import type { Animal, AnimalTransactionType, Img, InsumoHistoryEntry, InsumoType } from '@/types';
import PickupsSection from './PickupsSection';
import TazasSection from './TazasSection';

const INSUMO_CATEGORIES = [
  'Alimento',
  'Medicamentos',
  'Antiparasitarios',
  'Higiene y limpieza',
  'Cuchas y camas',
  'Accesorios',
  'Jaulas',
  'Tramperas',
  'Otros',
];

type MovementType = 'in' | 'back' | 'out' | 'lend';

const MOVEMENT_LABELS: Record<MovementType, string> = {
  in: 'Entró',
  back: 'Volvió (devolución)',
  out: 'Se usó',
  lend: 'Se prestó',
};

const DETAIL_LABELS: Record<MovementType, string> = {
  in: '¿De quién es la donación?',
  back: '¿Quién lo devolvió?',
  out: '¿En qué se usó o a quién?',
  lend: '¿A quién se lo prestamos?',
};

interface InsumoFormState {
  nombre: string;
  cat: string;
  lugar: string;
  unidad: string;
  cant: string;
  donante: string;
  compra: boolean;
  min: string;
  vence: string;
  notas: string;
  foto?: Img;
}

const EMPTY_INSUMO_FORM: InsumoFormState = {
  nombre: '',
  cat: 'Alimento',
  lugar: '',
  unidad: 'unidades',
  cant: '0',
  donante: '',
  compra: false,
  min: '',
  vence: '',
  notas: '',
};

/**
 * Supply inventory page with stock movements, loans and low stock alerts.
 */
export default function InsumosPage(): React.ReactElement {
  const { currentUser } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingInsumo, setEditingInsumo] = useState<InsumoType | null>(null);
  const [formState, setFormState] = useState<InsumoFormState>(EMPTY_INSUMO_FORM);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [detailInsumoId, setDetailInsumoId] = useState<string | null>(null);
  const [movementType, setMovementType] = useState<MovementType>('in');
  const [movementQuantity, setMovementQuantity] = useState<string>('1');
  const [movementDetail, setMovementDetail] = useState<string>('');
  const [movementAnimalId, setMovementAnimalId] = useState<string>('');
  const [isMoving, setIsMoving] = useState<boolean>(false);
  const [insumoToDelete, setInsumoToDelete] = useState<InsumoType | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [insumoMode, setInsumoMode] = useState<'stock' | 'levantar' | 'taza'>('stock');
  const processedModeRef = useRef<boolean>(false);

  useEffect(() => {
    if (processedModeRef.current) return;
    processedModeRef.current = true;
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'levantar') setInsumoMode('levantar');
    if (mode === 'tazas' || mode === 'taza') setInsumoMode('taza');
  }, []);

  const { items: insumos, loading } = useFirestoreCollection<InsumoType>('insumos', {
    orderByField: 'nombre',
    orderDirection: 'asc',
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

  const detailInsumo = detailInsumoId
    ? insumos.find((insumo) => insumo.id === detailInsumoId) || null
    : null;

  const isLowStock = (insumo: InsumoType): boolean =>
    Number(insumo.min || 0) > 0 && Number(insumo.cant || 0) <= Number(insumo.min || 0);

  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = { todos: insumos.length, poco: 0 };
    INSUMO_CATEGORIES.forEach((category) => {
      counts[category] = insumos.filter((insumo) => insumo.cat === category).length;
    });
    insumos.forEach((insumo) => {
      if (Number(insumo.min || 0) > 0 && Number(insumo.cant || 0) <= Number(insumo.min || 0)) {
        counts.poco += 1;
      }
    });
    return counts;
  }, [insumos]);

  const filteredInsumos = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return insumos
      .filter((insumo) => {
        if (categoryFilter === 'todos') return true;
        if (categoryFilter === 'poco') return isLowStock(insumo);
        return insumo.cat === categoryFilter;
      })
      .filter((insumo) => {
        if (!queryText) return true;
        return [insumo.nombre, insumo.cat, insumo.lugar, insumo.notas]
          .join(' ')
          .toLowerCase()
          .includes(queryText);
      })
      .sort(
        (firstInsumo, secondInsumo) =>
          Number(isLowStock(secondInsumo)) - Number(isLowStock(firstInsumo)) ||
          String(firstInsumo.nombre || '').localeCompare(String(secondInsumo.nombre || ''))
      );
  }, [insumos, categoryFilter, searchQuery]);

  const openCreateDialog = (): void => {
    setEditingInsumo(null);
    setFormState(EMPTY_INSUMO_FORM);
    setFormOpen(true);
  };

  const openEditDialog = (insumo: InsumoType): void => {
    setEditingInsumo(insumo);
    setFormState({
      nombre: insumo.nombre || '',
      cat: insumo.cat || 'Alimento',
      lugar: insumo.lugar || '',
      unidad: insumo.unidad || 'unidades',
      cant: String(insumo.cant ?? 0),
      donante: '',
      compra: false,
      min: insumo.min ? String(insumo.min) : '',
      vence: insumo.vence || '',
      notas: insumo.notas || '',
      foto: insumo.foto,
    });
    setFormOpen(true);
  };

  const handleSaveInsumo = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const nombre = formState.nombre.trim();
    if (!nombre) {
      handleToast({ type: 'warning', title: 'Falta el nombre', text: 'Poné qué es el insumo.' });
      return;
    }

    const now = Date.now();
    const cantidad = Math.max(0, Number(formState.cant) || 0);
    const donorText = formState.compra
      ? `Compra de PLAM${formState.donante.trim() ? ` — ${formState.donante.trim()}` : ''}`
      : formState.donante.trim();
    if (!editingInsumo && cantidad > 0 && !donorText) {
      handleToast({
        type: 'warning',
        title: 'Falta el donante',
        text: 'Contá de quién es la donación o marcá que lo compramos.',
      });
      return;
    }

    setIsSaving(true);
    try {
      if (editingInsumo) {
        const historyEntry: InsumoHistoryEntry = {
          t: now,
          a: currentUser.id,
          aName: currentUser.name,
          txt: 'Editó el insumo',
        };
        const updatedHistory = [historyEntry, ...(editingInsumo.hist || [])].slice(0, 40);
        await postFirestoreData({
          data: {
            nombre,
            cat: formState.cat,
            lugar: formState.lugar.trim(),
            unidad: formState.unidad.trim() || 'unidades',
            min: Math.max(0, Number(formState.min) || 0),
            vence: formState.vence,
            notas: formState.notas.trim(),
            foto: formState.foto || null,
            hist: updatedHistory,
            u: now,
            ua: currentUser.id,
          },
          currentCollection: 'insumos',
          id: editingInsumo.id,
        });
        handleToast({ type: 'success', title: 'Insumo actualizado', text: '' });
      } else {
        const historyEntry: InsumoHistoryEntry = {
          t: now,
          a: currentUser.id,
          aName: currentUser.name,
          txt: `Lo cargó con ${cantidad} ${formState.unidad.trim() || 'unidades'}${donorText ? ` — ${donorText}` : ''}`,
        };
        await postFirestoreData({
          data: {
            nombre,
            cat: formState.cat,
            lugar: formState.lugar.trim(),
            unidad: formState.unidad.trim() || 'unidades',
            cant: cantidad,
            prest: 0,
            min: Math.max(0, Number(formState.min) || 0),
            vence: formState.vence,
            notas: formState.notas.trim(),
            foto: formState.foto || null,
            hist: [historyEntry],
            u: now,
            ua: currentUser.id,
          },
          currentCollection: 'insumos',
        });
        handleToast({ type: 'success', title: 'Insumo cargado', text: '' });
      }
      setFormOpen(false);
      setEditingInsumo(null);
      setFormState(EMPTY_INSUMO_FORM);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_INSUMO_ERROR',
        message: 'Error saving supply item:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo guardar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const openDetailDialog = (insumo: InsumoType, initialMovement: MovementType = 'in'): void => {
    setDetailInsumoId(insumo.id);
    setMovementType(initialMovement);
    setMovementQuantity('1');
    setMovementDetail('');
    setMovementAnimalId('');
  };

  const handleMovement = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!detailInsumo || !currentUser) return;
    const quantity = Math.abs(Number(movementQuantity) || 0);
    const detail = movementDetail.trim();
    if (!quantity) {
      handleToast({ type: 'warning', title: 'Poné la cantidad', text: '' });
      return;
    }
    if (!detail) {
      handleToast({
        type: 'warning',
        title: 'Falta el detalle',
        text: DETAIL_LABELS[movementType],
      });
      return;
    }
    const currentStock = Number(detailInsumo.cant || 0);
    const currentLent = Number(detailInsumo.prest || 0);
    if ((movementType === 'out' || movementType === 'lend') && quantity > currentStock) {
      handleToast({
        type: 'warning',
        title: 'No hay stock suficiente',
        text: `Solo hay ${currentStock} ${detailInsumo.unidad || 'u.'} en stock.`,
      });
      return;
    }
    if (movementType === 'back' && quantity > currentLent) {
      handleToast({
        type: 'warning',
        title: 'No coincide con lo prestado',
        text: `Figuran ${currentLent} ${detailInsumo.unidad || 'u.'} prestadas.`,
      });
      return;
    }

    const stockDelta = movementType === 'in' || movementType === 'back' ? quantity : -quantity;
    const loanDelta = movementType === 'lend' ? quantity : movementType === 'back' ? -quantity : 0;
    const newStock = Math.max(0, Math.round((currentStock + stockDelta) * 100) / 100);
    const newLent = Math.max(0, Math.round((currentLent + loanDelta) * 100) / 100);
    const now = Date.now();
    const animal = movementAnimalId
      ? activeAnimals.find((item) => item.id === movementAnimalId)
      : undefined;
    const movementText = `${MOVEMENT_LABELS[movementType]} ${quantity} ${detailInsumo.unidad || 'u.'} — ${detail}${animal ? ` · para ${animal.name || 'caso'}` : ''}`;
    const historyEntry: InsumoHistoryEntry = {
      t: now,
      a: currentUser.id,
      aName: currentUser.name,
      txt: movementText,
    };

    setIsMoving(true);
    try {
      await updateDoc(doc(db, 'insumos', detailInsumo.id), {
        cant: newStock,
        prest: newLent,
        hist: [historyEntry, ...(detailInsumo.hist || [])].slice(0, 40),
        u: now,
        ua: currentUser.id,
      });

      if (animal) {
        const transaction: AnimalTransactionType = {
          id: animal.id,
          name: animal.name || '',
          img: animal.images?.[0],
          transactionType: 'supply',
          transactionNote: movementText,
          date: now,
          modifiedBy: currentUser.id,
          since: now,
          changes: {
            after: {
              notes: [`[Insumos] ${movementText}`],
            },
          },
        };
        try {
          await postTransactionData({ data: transaction });
        } catch (transactionError) {
          logger({
            level: 'warn',
            code: 'INSUMO_ANIMAL_EVENT_ERROR',
            message: 'Supply movement saved but animal event failed:',
            data: transactionError,
          });
        }
      }

      handleToast({ type: 'success', title: 'Stock actualizado', text: '' });
      setMovementDetail('');
      setMovementQuantity('1');
      setMovementAnimalId('');
    } catch (error) {
      logger({
        level: 'error',
        code: 'MOVE_INSUMO_ERROR',
        message: 'Error updating stock:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo actualizar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsMoving(false);
    }
  };

  const handleDeleteInsumo = async (): Promise<void> => {
    if (!insumoToDelete) return;
    setIsDeleting(true);
    try {
      await deleteFirestoreData({ collection: 'insumos', docId: insumoToDelete.id });
      handleToast({ type: 'success', title: 'Insumo eliminado', text: '' });
      if (detailInsumoId === insumoToDelete.id) setDetailInsumoId(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_INSUMO_ERROR',
        message: 'Error deleting supply item:',
        data: error,
      });
      handleToast({
        type: 'error',
        title: 'No se pudo eliminar',
        text: 'Intentá de nuevo.',
      });
    } finally {
      setIsDeleting(false);
      setInsumoToDelete(null);
    }
  };

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="/plam-admin">
      <main className="admin-page flex min-h-screen w-full min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="admin-eyebrow">Depósito</p>
            <h1 className="admin-title mt-2">Insumos</h1>
            <p className="admin-subtitle">
              Stock, cosas para levantar, tazas, préstamos y movimientos.
            </p>
          </div>
          {insumoMode === 'stock' && (
            <button type="button" onClick={openCreateDialog} className={ADMIN_PRIMARY_BUTTON}>
              + Insumo
            </button>
          )}
        </header>

        <div className="admin-toolbar max-w-5xl">
          {(
            [
              ['stock', '📦 Stock'],
              ['levantar', '🚗 Para levantar'],
              ['taza', '☕ Tazas'],
            ] as Array<[typeof insumoMode, string]>
          ).map(([modeKey, label]) => (
            <button
              key={modeKey}
              type="button"
              onClick={() => setInsumoMode(modeKey)}
              aria-pressed={insumoMode === modeKey}
              className={`${ADMIN_CHIP_CLASS} ${
                insumoMode === modeKey
                  ? 'border-green-forest bg-green-forest text-paper-light'
                  : 'border-transparent bg-transparent text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {insumoMode === 'levantar' ? (
          <PickupsSection />
        ) : insumoMode === 'taza' ? (
          <TazasSection />
        ) : (
          <>
            <div className="flex max-w-5xl flex-wrap gap-2">
              {[
                ['todos', 'Todos'],
                ['poco', 'Poco stock'],
                ...INSUMO_CATEGORIES.filter((category) => filterCounts[category] > 0).map(
                  (category) => [category, category] as [string, string]
                ),
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategoryFilter(key)}
                  aria-pressed={categoryFilter === key}
                  className={`${ADMIN_CHIP_CLASS} ${
                    categoryFilter === key
                      ? 'border-green-forest bg-green-forest text-paper-light'
                      : 'border-ink/15 bg-paper-light text-ink'
                  } ${key === 'poco' && filterCounts.poco > 0 && categoryFilter !== key ? 'border-signal text-signal' : ''}`}
                >
                  {label}
                  <span className="opacity-70">{filterCounts[key] || 0}</span>
                </button>
              ))}
            </div>

            <div className="max-w-5xl">
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar insumo o veterinaria…"
                aria-label="Buscar insumos"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            {loading ? (
              <Loader />
            ) : filteredInsumos.length === 0 ? (
              <div className="admin-empty max-w-5xl">
                <p className="font-bold">
                  {insumos.length
                    ? 'No hay insumos con ese filtro.'
                    : 'Todavía no hay insumos cargados.'}
                </p>
                <p className="text-xs">Cargá lo que tienen con el botón “+ Insumo”.</p>
              </div>
            ) : (
              <section className="flex max-w-5xl flex-col gap-3">
                {filteredInsumos.map((insumo) => (
                  <article
                    key={insumo.id}
                    className={`${ADMIN_CARD_CLASS} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                      isLowStock(insumo) ? 'border-l-4 border-l-signal' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openDetailDialog(insumo, 'in')}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {insumo.foto?.imgUrl ? (
                        <img
                          src={insumo.foto.imgUrl}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                        />
                      ) : (
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-paper font-display text-2xl font-extrabold text-green-forest">
                          {(insumo.nombre || '?').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-display text-lg font-extrabold text-ink">
                          {insumo.nombre}
                        </span>
                        <span className="block text-xs font-semibold text-ink/55">
                          {[insumo.cat, insumo.lugar].filter(Boolean).join(' · ')}
                          {Number(insumo.prest || 0) > 0
                            ? ` · ${Number(insumo.prest)} prestada(s)`
                            : ''}
                        </span>
                        {isLowStock(insumo) && (
                          <span className="mt-1 inline-block rounded-full bg-signal/15 px-2 py-0.5 text-[11px] font-extrabold text-signal">
                            Reponer
                          </span>
                        )}
                      </span>
                    </button>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        aria-label={`Sacar ${insumo.nombre}`}
                        onClick={() => openDetailDialog(insumo, 'out')}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink/10 bg-paper font-display text-xl font-extrabold text-ink hover:bg-sun"
                      >
                        −
                      </button>
                      <div className="min-w-16 text-center">
                        <span
                          className={`block font-display text-xl font-extrabold leading-none ${
                            isLowStock(insumo) ? 'text-signal' : 'text-ink'
                          }`}
                        >
                          {Number(insumo.cant || 0)}
                        </span>
                        <span className="text-[10px] font-semibold text-ink/50">
                          {insumo.unidad || 'u.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Sumar ${insumo.nombre}`}
                        onClick={() => openDetailDialog(insumo, 'in')}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink/10 bg-paper font-display text-xl font-extrabold text-ink hover:bg-sun"
                      >
                        +
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>

      <AdminDialog
        isOpen={formOpen}
        title={editingInsumo ? 'Editar insumo' : 'Nuevo insumo'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveInsumo(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="insumo-nombre" className={ADMIN_LABEL_CLASS}>
              Qué es
            </label>
            <input
              id="insumo-nombre"
              type="text"
              required
              value={formState.nombre}
              onChange={(event) => setFormState({ ...formState, nombre: event.target.value })}
              placeholder="Ej.: Ración cachorro 15 kg"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="insumo-cat" className={ADMIN_LABEL_CLASS}>
                Categoría
              </label>
              <select
                id="insumo-cat"
                value={formState.cat}
                onChange={(event) => setFormState({ ...formState, cat: event.target.value })}
                className={ADMIN_SELECT_CLASS}
              >
                {INSUMO_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="insumo-lugar" className={ADMIN_LABEL_CLASS}>
                Dónde está
              </label>
              <input
                id="insumo-lugar"
                type="text"
                value={formState.lugar}
                onChange={(event) => setFormState({ ...formState, lugar: event.target.value })}
                placeholder="Veterinaria o casa"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          {!editingInsumo && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="insumo-cant" className={ADMIN_LABEL_CLASS}>
                  Cantidad que hay
                </label>
                <input
                  id="insumo-cant"
                  type="number"
                  min="0"
                  step="any"
                  value={formState.cant}
                  onChange={(event) => setFormState({ ...formState, cant: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="insumo-donante" className={ADMIN_LABEL_CLASS}>
                  ¿De quién es la donación?
                </label>
                <input
                  id="insumo-donante"
                  type="text"
                  value={formState.donante}
                  onChange={(event) => setFormState({ ...formState, donante: event.target.value })}
                  placeholder="Obligatorio si hay cantidad"
                  className={ADMIN_INPUT_CLASS}
                />
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-extrabold text-ink">
                  <input
                    type="checkbox"
                    checked={formState.compra}
                    onChange={(event) =>
                      setFormState({ ...formState, compra: event.target.checked })
                    }
                    className="admin-checkbox"
                  />
                  🛒 Lo compramos nosotr@s
                </label>
              </div>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="insumo-unidad" className={ADMIN_LABEL_CLASS}>
                Unidad
              </label>
              <input
                id="insumo-unidad"
                type="text"
                value={formState.unidad}
                onChange={(event) => setFormState({ ...formState, unidad: event.target.value })}
                placeholder="bolsas, cajas, comprimidos…"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="insumo-min" className={ADMIN_LABEL_CLASS}>
                Avisar cuando queden
              </label>
              <input
                id="insumo-min"
                type="number"
                min="0"
                step="any"
                value={formState.min}
                onChange={(event) => setFormState({ ...formState, min: event.target.value })}
                placeholder="Ej.: 2"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="insumo-vence" className={ADMIN_LABEL_CLASS}>
              Vencimiento
            </label>
            <input
              id="insumo-vence"
              type="date"
              value={formState.vence}
              onChange={(event) => setFormState({ ...formState, vence: event.target.value })}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="insumo-notas" className={ADMIN_LABEL_CLASS}>
              Notas
            </label>
            <textarea
              id="insumo-notas"
              value={formState.notas}
              onChange={(event) => setFormState({ ...formState, notas: event.target.value })}
              rows={2}
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <div>
            <span className={ADMIN_LABEL_CLASS}>Foto</span>
            {formState.foto?.imgUrl && (
              <div className="mb-2 flex items-center gap-3">
                <img
                  src={formState.foto.imgUrl}
                  alt="Foto del insumo"
                  className="h-16 w-16 rounded-2xl object-cover"
                />
                <button
                  type="button"
                  onClick={() => setFormState({ ...formState, foto: undefined })}
                  className={ADMIN_SMALL_BUTTON}
                >
                  Quitar foto
                </button>
              </div>
            )}
            <UploadImages
              onImagesAdd={(images) => {
                if (images[0]) setFormState((previous) => ({ ...previous, foto: images[0] }));
              }}
              maxFiles={1}
              currentFolder="others"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className={ADMIN_GHOST_BUTTON}>
              Cancelar
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
              {isSaving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        isOpen={detailInsumo !== null}
        title={detailInsumo?.nombre || 'Insumo'}
        onClose={() => setDetailInsumoId(null)}
      >
        {detailInsumo && (
          <div className="flex flex-col gap-4">
            {detailInsumo.foto?.imgUrl && (
              <img
                src={detailInsumo.foto.imgUrl}
                alt={detailInsumo.nombre}
                className="max-h-48 w-full rounded-2xl object-cover"
              />
            )}
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-2xl bg-paper p-3">
                <dt className="text-[11px] font-extrabold uppercase text-ink/50">Hay</dt>
                <dd className="font-display text-xl font-extrabold text-ink">
                  {Number(detailInsumo.cant || 0)} {detailInsumo.unidad || 'u.'}
                </dd>
              </div>
              {Number(detailInsumo.prest || 0) > 0 && (
                <div className="rounded-2xl bg-paper p-3">
                  <dt className="text-[11px] font-extrabold uppercase text-ink/50">Prestadas</dt>
                  <dd className="font-display text-xl font-extrabold text-ink">
                    {Number(detailInsumo.prest)} {detailInsumo.unidad || 'u.'}
                  </dd>
                </div>
              )}
              {[
                ['Categoría', detailInsumo.cat],
                ['Dónde está', detailInsumo.lugar],
                ['Aviso de poco stock', detailInsumo.min ? `con ${detailInsumo.min} o menos` : ''],
                ['Vence', detailInsumo.vence ? formatDateKey(detailInsumo.vence) : ''],
                ['Notas', detailInsumo.notas],
              ]
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-paper p-3">
                    <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
                    <dd className="font-semibold text-ink">{value}</dd>
                  </div>
                ))}
            </dl>

            <form
              onSubmit={(event) => void handleMovement(event)}
              className="flex flex-col gap-3 rounded-2xl border-2 border-ink/10 bg-paper p-3"
            >
              <div className="flex flex-wrap gap-2">
                {(Object.keys(MOVEMENT_LABELS) as MovementType[]).map((type) => (
                  <label
                    key={type}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold ${
                      movementType === type
                        ? 'border-green-forest bg-green-forest text-paper-light'
                        : 'border-ink/15 bg-paper-light text-ink'
                    }`}
                  >
                    <input
                      type="radio"
                      name="movement-type"
                      value={type}
                      checked={movementType === type}
                      onChange={() => setMovementType(type)}
                      className="sr-only"
                    />
                    {MOVEMENT_LABELS[type]}
                  </label>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="movement-quantity" className={ADMIN_LABEL_CLASS}>
                    Cantidad ({detailInsumo.unidad || 'u.'})
                  </label>
                  <input
                    id="movement-quantity"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={movementQuantity}
                    onChange={(event) => setMovementQuantity(event.target.value)}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="movement-detail" className={ADMIN_LABEL_CLASS}>
                    {DETAIL_LABELS[movementType]}
                  </label>
                  <input
                    id="movement-detail"
                    type="text"
                    required
                    value={movementDetail}
                    onChange={(event) => setMovementDetail(event.target.value)}
                    placeholder="Donante, caso, hogar de tránsito…"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="movement-animal" className={ADMIN_LABEL_CLASS}>
                  ¿Para qué animal? (opcional)
                </label>
                <select
                  id="movement-animal"
                  value={movementAnimalId}
                  onChange={(event) => setMovementAnimalId(event.target.value)}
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
              <button type="submit" disabled={isMoving} className={ADMIN_PRIMARY_BUTTON}>
                {isMoving ? 'Registrando…' : 'Registrar movimiento'}
              </button>
            </form>

            <div>
              <h3 className="mb-2 font-display text-lg font-extrabold text-ink">Movimientos</h3>
              {(detailInsumo.hist || []).length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">Sin movimientos.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {(detailInsumo.hist || []).map((entry, index) => (
                    <li
                      key={`${entry.t}-${index}`}
                      className="rounded-2xl border-2 border-ink/5 bg-paper px-3 py-2 text-xs font-semibold text-ink"
                    >
                      {entry.txt}
                      <span className="mt-1 block text-[11px] text-ink/50">
                        {entry.aName || entry.a || 'Sistema'} · {formatRelativeTime(entry.t)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const insumo = detailInsumo;
                  setDetailInsumoId(null);
                  openEditDialog(insumo);
                }}
                className={ADMIN_GHOST_BUTTON}
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => setInsumoToDelete(detailInsumo)}
                className={ADMIN_DANGER_BUTTON}
              >
                Eliminar insumo
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      <ConfirmDialog
        isOpen={insumoToDelete !== null}
        title="Eliminar insumo"
        message={`¿Seguro que querés eliminar “${insumoToDelete?.nombre}”? Esta acción no se puede deshacer.`}
        confirmText={isDeleting ? 'Eliminando…' : 'Eliminar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDeleteInsumo()}
        onCancel={() => setInsumoToDelete(null)}
      />
    </ProtectedRoute>
  );
}
