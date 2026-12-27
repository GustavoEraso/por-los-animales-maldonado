'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { getFirestoreDocById } from '@/lib/firebase/getFirestoreDocById';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { handleToast } from '@/lib/handleToast';
import generateId from '@/lib/generateId';
import { formatDateKey, formatMoney, getTodayKeyUY } from '@/lib/adminFormat';
import {
  ADMIN_CARD_CLASS,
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
  FinanceAccountType,
  FinanceMovementType,
  VetMovementKind,
  VetMovementType,
  VetPrivateInfoType,
  VetSettingsType,
  VetType,
} from '@/types';
import { logger } from '@/lib/logger';

interface VetsSectionProps {
  accounts: FinanceAccountType[];
  accountMovements: FinanceMovementType[];
}

interface VetWithDetails extends VetType, Omit<VetPrivateInfoType, 'id'> {}

interface VetFormState {
  nombre: string;
  contacto: string;
  situacion: string;
  aviso: string;
  consulta: string;
  internacion: string;
  urgencias: string;
  cc: string;
  formaPago: string;
  procedimiento: string;
  factura: string;
  notas: string;
  detalle: boolean;
}

const EMPTY_VET_FORM: VetFormState = {
  nombre: '',
  contacto: '',
  situacion: '',
  aviso: '',
  consulta: '',
  internacion: '',
  urgencias: '',
  cc: '',
  formaPago: '',
  procedimiento: '',
  factura: '',
  notas: '',
  detalle: true,
};

interface VetMovementFormState {
  mode: 'create' | 'edit';
  tipo: VetMovementKind;
  vetId: string;
  movement?: VetMovementType;
}

const VET_MOVEMENT_LABELS: Record<VetMovementKind, string> = {
  gasto: 'Gasto',
  pago: 'Pago',
  entrega: 'Entrega directa',
  nc: 'Nota de crédito',
};

const VET_FORM_FIELDS: Array<[keyof VetFormState, string]> = [
  ['nombre', 'Nombre'],
  ['contacto', 'Contacto'],
  ['situacion', 'Cuándo la usamos'],
  ['aviso', 'Cómo avisar'],
  ['consulta', '¿Cobra consulta?'],
  ['internacion', 'Internación'],
  ['urgencias', 'Urgencias'],
  ['cc', '¿Cuenta corriente?'],
  ['formaPago', 'Forma de pago'],
  ['procedimiento', 'Procedimiento'],
  ['factura', '¿Emite factura?'],
  ['notas', 'Notas'],
];

/**
 * Veterinary current-account section inside Contabilidad.
 */
export default function VetsSection({
  accounts,
  accountMovements,
}: VetsSectionProps): React.ReactElement {
  const { currentUser } = useAuth();
  const [selectedVetId, setSelectedVetId] = useState<string | null>(null);
  const [vetFormOpen, setVetFormOpen] = useState<boolean>(false);
  const [editingVet, setEditingVet] = useState<VetWithDetails | null>(null);
  const [vetForm, setVetForm] = useState<VetFormState>(EMPTY_VET_FORM);
  const [movementForm, setMovementForm] = useState<VetMovementFormState | null>(null);
  const [mvForm, setMvForm] = useState({
    monto: '',
    fecha: getTodayKeyUY(),
    animal: '',
    resp: '',
    detalle: '',
    animalId: '',
    liq: '',
    doc: '',
    nota: '',
    origen: '',
    cuentaId: '',
  });
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null);
  const [movementToDelete, setMovementToDelete] = useState<VetMovementType | null>(null);
  const [vetToDelete, setVetToDelete] = useState<VetWithDetails | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [protocol, setProtocol] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const { items: vetBasics } = useFirestoreCollection<VetType>('vets', { limitCount: 200 });
  const { items: vetPrivateInfos } = useFirestoreCollection<VetPrivateInfoType>('vetPrivateInfo', {
    limitCount: 200,
  });
  const vets = useMemo<VetWithDetails[]>(() => {
    const privateById = new Map(vetPrivateInfos.map((info) => [info.id, info]));
    return vetBasics.map((vet) => ({ ...vet, ...(privateById.get(vet.id) || {}) }));
  }, [vetBasics, vetPrivateInfos]);
  const { items: vetMovements } = useFirestoreCollection<VetMovementType>('vetMovements', {
    limitCount: 2000,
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

  useEffect(() => {
    let isActive = true;
    const loadProtocol = async (): Promise<void> => {
      try {
        const settings = await getFirestoreDocById<VetSettingsType>({
          currentCollection: 'config',
          id: 'vetSettings',
          logNotFound: false,
        });
        if (isActive) setProtocol(settings?.protocolo || []);
      } catch {
        if (isActive) setProtocol([]);
      }
    };
    void loadProtocol();
    return () => {
      isActive = false;
    };
  }, []);

  const sortedVets = useMemo(
    () =>
      [...vets].sort(
        (firstVet, secondVet) =>
          (firstVet.orden || 99) - (secondVet.orden || 99) ||
          String(firstVet.nombre || '').localeCompare(String(secondVet.nombre || ''))
      ),
    [vets]
  );

  const selectedVet = selectedVetId
    ? sortedVets.find((vet) => vet.id === selectedVetId) || null
    : null;

  const selectedMovement = selectedMovementId
    ? vetMovements.find((movement) => movement.id === selectedMovementId) || null
    : null;

  const currentYear = getTodayKeyUY().slice(0, 4);

  const calcVet = (vetId: string) => {
    const movements = vetMovements.filter((movement) => movement.vet === vetId);
    let gastos = 0;
    let pagos = 0;
    let entregas = 0;
    let notasCredito = 0;
    let paidThisYear = 0;
    let lastPayment: VetMovementType | null = null;
    let lastExpenseDate = '';
    for (const movement of movements) {
      const amount = Number(movement.monto || 0);
      if (movement.tipo === 'gasto') {
        gastos += amount;
        if (String(movement.fecha) > lastExpenseDate) lastExpenseDate = String(movement.fecha);
      } else if (movement.tipo === 'pago') {
        pagos += amount;
        if (String(movement.fecha).startsWith(currentYear)) paidThisYear += amount;
        if (!lastPayment || String(movement.fecha) > String(lastPayment.fecha)) {
          lastPayment = movement;
        }
      } else if (movement.tipo === 'entrega') {
        entregas += amount;
      } else {
        notasCredito += amount;
      }
    }
    return {
      movements,
      gastos,
      pagos,
      entregas,
      notasCredito,
      paidThisYear,
      lastPayment,
      lastExpenseDate,
      saldo: gastos - pagos - entregas - notasCredito,
    };
  };

  const openCreateVet = (): void => {
    setEditingVet(null);
    setVetForm(EMPTY_VET_FORM);
    setVetFormOpen(true);
  };

  const openEditVet = (vet: VetWithDetails): void => {
    setEditingVet(vet);
    setVetForm({
      nombre: vet.nombre || '',
      contacto: vet.contacto || '',
      situacion: vet.situacion || '',
      aviso: vet.aviso || '',
      consulta: vet.consulta || '',
      internacion: vet.internacion || '',
      urgencias: vet.urgencias || '',
      cc: vet.cc || '',
      formaPago: vet.formaPago || '',
      procedimiento: vet.procedimiento || '',
      factura: vet.factura || '',
      notas: vet.notas || '',
      detalle: Boolean(vet.detalle),
    });
    setVetFormOpen(true);
  };

  const handleSaveVet = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const nombre = vetForm.nombre.trim();
    if (!nombre) {
      handleToast({ type: 'warning', title: 'Falta el nombre', text: '' });
      return;
    }
    setIsSaving(true);
    try {
      const privateData = {
        contacto: vetForm.contacto.trim(),
        situacion: vetForm.situacion.trim(),
        aviso: vetForm.aviso.trim(),
        consulta: vetForm.consulta.trim(),
        internacion: vetForm.internacion.trim(),
        urgencias: vetForm.urgencias.trim(),
        cc: vetForm.cc.trim(),
        formaPago: vetForm.formaPago.trim(),
        procedimiento: vetForm.procedimiento.trim(),
        factura: vetForm.factura.trim(),
        notas: vetForm.notas.trim(),
        detalle: vetForm.detalle,
      };
      const vetId = editingVet?.id || generateId();
      const basicData = {
        nombre,
        orden: editingVet?.orden ?? 99,
        a: editingVet?.a || currentUser.id,
        t: editingVet?.t || Date.now(),
      };
      await Promise.all([
        setDoc(doc(db, 'vets', vetId), basicData),
        setDoc(doc(db, 'vetPrivateInfo', vetId), privateData),
      ]);
      if (!editingVet) setSelectedVetId(vetId);
      handleToast({ type: 'success', title: 'Veterinaria guardada', text: '' });
      setVetFormOpen(false);
      setEditingVet(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_VET_ERROR',
        message: 'Error saving vet:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteVet = async (): Promise<void> => {
    if (!vetToDelete) return;
    setIsSaving(true);
    try {
      await Promise.all([
        deleteDoc(doc(db, 'vets', vetToDelete.id)),
        deleteDoc(doc(db, 'vetPrivateInfo', vetToDelete.id)).catch(() => {}),
      ]);
      setSelectedVetId(null);
      handleToast({ type: 'success', title: 'Veterinaria borrada', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_VET_ERROR',
        message: 'Error deleting vet:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo borrar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
      setVetToDelete(null);
    }
  };

  const openNewVetMovement = (vetId: string, tipo: VetMovementKind): void => {
    setMovementForm({ mode: 'create', tipo, vetId });
    setMvForm({
      monto: '',
      fecha: getTodayKeyUY(),
      animal: '',
      resp: '',
      detalle: '',
      animalId: '',
      liq: '',
      doc: '',
      nota: '',
      origen: '',
      cuentaId: '',
    });
  };

  const openEditVetMovement = (movement: VetMovementType): void => {
    setSelectedMovementId(null);
    setMovementForm({
      mode: 'edit',
      tipo: movement.tipo,
      vetId: movement.vet,
      movement,
    });
    setMvForm({
      monto: String(movement.monto ?? ''),
      fecha: movement.fecha || getTodayKeyUY(),
      animal: movement.animal || '',
      resp: movement.resp || '',
      detalle: movement.detalle || '',
      animalId: movement.animalId || '',
      liq: movement.liq || '',
      doc: movement.doc || '',
      nota: movement.nota || '',
      origen: movement.origen || '',
      cuentaId:
        accountMovements.find((accountMovement) => accountMovement.id === movement.movId)
          ?.cuentaId || '',
    });
  };

  const handleSaveVetMovement = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!movementForm || !currentUser) return;
    const amount = Math.abs(Number(mvForm.monto) || 0);
    if (!amount) {
      handleToast({ type: 'warning', title: 'Falta el monto', text: 'Ingresá un monto.' });
      return;
    }
    setIsSaving(true);
    try {
      const vet = sortedVets.find((item) => item.id === movementForm.vetId);
      const previous = movementForm.movement;
      const tipo = movementForm.tipo;
      const cuentaId = tipo === 'pago' ? mvForm.cuentaId : '';
      let movId = previous?.movId || '';
      let desdeMov = Boolean(previous?.desdeMov);
      const existingAccountMovement = movId
        ? accountMovements.find((item) => item.id === movId)
        : undefined;

      if (tipo === 'pago' && cuentaId) {
        if (existingAccountMovement) {
          await updateDoc(doc(db, 'financeMovements', movId), {
            monto: amount,
            fecha: mvForm.fecha,
            cuentaId,
            vet: movementForm.vetId,
          });
        } else {
          movId = generateId();
          await postFirestoreData({
            data: {
              tipo: 'pago',
              monto: amount,
              fecha: mvForm.fecha || getTodayKeyUY(),
              concepto: `${vet?.nombre || 'Veterinaria'}${mvForm.detalle.trim() ? ` — ${mvForm.detalle.trim()}` : ''}`,
              cat: 'Veterinaria',
              cuentaId,
              prov: vet?.nombre || '',
              vet: movementForm.vetId,
              animalId: mvForm.animalId,
              link: '',
              a: currentUser.id,
              aName: currentUser.name,
              t: Date.now(),
            },
            currentCollection: 'financeMovements',
            id: movId,
          });
          desdeMov = true;
        }
      } else if (movId && existingAccountMovement) {
        if (desdeMov) {
          await deleteDoc(doc(db, 'financeMovements', movId)).catch(() => {});
        } else {
          await updateDoc(doc(db, 'financeMovements', movId), { vet: '' }).catch(() => {});
        }
        movId = '';
        desdeMov = false;
      }

      const data = {
        vet: movementForm.vetId,
        tipo,
        monto: amount,
        fecha: mvForm.fecha || getTodayKeyUY(),
        animal: mvForm.animal.trim(),
        resp: mvForm.resp.trim(),
        detalle: mvForm.detalle.trim(),
        animalId: mvForm.animalId,
        liq: mvForm.liq.trim(),
        doc: mvForm.doc.trim(),
        nota: mvForm.nota.trim(),
        origen: mvForm.origen.trim(),
        movId,
        desdeMov,
      };
      if (previous) {
        await updateDoc(doc(db, 'vetMovements', previous.id), data);
      } else {
        await postFirestoreData({
          data: { ...data, a: currentUser.id, aName: currentUser.name, t: Date.now() },
          currentCollection: 'vetMovements',
          id: generateId(),
        });
      }
      handleToast({ type: 'success', title: 'Guardado', text: '' });
      setMovementForm(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_VET_MOVEMENT_ERROR',
        message: 'Error saving vet movement:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteVetMovement = async (): Promise<void> => {
    if (!movementToDelete) return;
    setIsSaving(true);
    try {
      if (movementToDelete.movId) {
        if (movementToDelete.desdeMov) {
          await deleteDoc(doc(db, 'financeMovements', movementToDelete.movId)).catch(() => {});
        } else {
          await updateDoc(doc(db, 'financeMovements', movementToDelete.movId), {
            vet: '',
          }).catch(() => {});
        }
      }
      await deleteDoc(doc(db, 'vetMovements', movementToDelete.id));
      setSelectedMovementId(null);
      handleToast({ type: 'success', title: 'Movimiento borrado', text: '' });
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_VET_MOVEMENT_ERROR',
        message: 'Error deleting vet movement:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo borrar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
      setMovementToDelete(null);
    }
  };

  const filteredVetMovements = selectedVet
    ? calcVet(selectedVet.id)
        .movements.filter((movement) => {
          const queryText = searchQuery.trim().toLowerCase();
          if (!queryText) return true;
          return [
            movement.animal,
            movement.detalle,
            movement.resp,
            movement.doc,
            movement.liq,
            movement.origen,
            movement.nota,
          ]
            .join(' ')
            .toLowerCase()
            .includes(queryText);
        })
        .sort(
          (firstMovement, secondMovement) =>
            String(secondMovement.fecha).localeCompare(String(firstMovement.fecha)) ||
            String(secondMovement.id).localeCompare(String(firstMovement.id))
        )
    : [];

  const linkedMovIds = new Set(
    selectedVet
      ? calcVet(selectedVet.id)
          .movements.map((movement) => movement.movId)
          .filter((value): value is string => Boolean(value))
      : []
  );
  const unlinkedAccountPayments = selectedVet
    ? accountMovements.filter(
        (movement) =>
          movement.vet === selectedVet.id &&
          movement.tipo === 'pago' &&
          !linkedMovIds.has(movement.id)
      )
    : [];

  const renderVetBalance = (vetId: string): React.ReactElement => {
    const summary = calcVet(vetId);
    if (summary.gastos === 0) {
      return (
        <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-extrabold text-ink/60">
          Sin gastos cargados
        </span>
      );
    }
    if (summary.saldo > 0.5) {
      return (
        <span className="rounded-full bg-signal px-2 py-0.5 text-[11px] font-extrabold text-paper-light">
          Debemos {formatMoney(summary.saldo)}
        </span>
      );
    }
    if (summary.saldo < -0.5) {
      return (
        <span className="rounded-full bg-sun px-2 py-0.5 text-[11px] font-extrabold text-ink">
          Faltan cargar gastos por {formatMoney(-summary.saldo)}
        </span>
      );
    }
    return (
      <span className="rounded-full bg-green-forest/15 px-2 py-0.5 text-[11px] font-extrabold text-green-forest">
        Al día ✓
      </span>
    );
  };

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-ink/65">
        La cuenta corriente de cada veterinaria: lo que nos cobran, lo que les pagamos y lo que les
        entregan directo.
      </p>

      {sortedVets.length === 0 ? (
        <div className="admin-empty">
          <p className="font-bold">Todavía no hay veterinarias cargadas.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sortedVets.map((vet) => {
            const summary = calcVet(vet.id);
            return (
              <button
                key={vet.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedVetId(vet.id);
                }}
                className={`${ADMIN_CARD_CLASS} w-full text-left`}
              >
                <h3 className="font-display text-lg font-extrabold text-ink">{vet.nombre}</h3>
                {vet.situacion && (
                  <p className="text-xs font-semibold text-ink/55">{vet.situacion}</p>
                )}
                <div className="mt-1.5">{renderVetBalance(vet.id)}</div>
                <p className="mt-1 text-[11px] font-semibold text-ink/50">
                  Pagado en {currentYear}: {formatMoney(summary.paidThisYear)}
                  {summary.lastPayment
                    ? ` · último pago ${formatDateKey(summary.lastPayment.fecha)}`
                    : ''}
                  {summary.lastExpenseDate
                    ? ` · gastos cargados hasta el ${formatDateKey(summary.lastExpenseDate)}`
                    : ''}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {protocol.length > 0 && (
        <details className={`${ADMIN_PANEL_CLASS} text-sm font-semibold text-ink/75`}>
          <summary className="cursor-pointer font-extrabold text-ink">
            Cómo trabajamos con las veterinarias
          </summary>
          <ul className="mt-2 list-disc pl-5">
            {protocol.map((line) => (
              <li key={line} className="mb-1">
                {line}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={openCreateVet} className={ADMIN_GHOST_BUTTON}>
          + Veterinaria
        </button>
      </div>

      <AdminDialog
        isOpen={vetFormOpen}
        title={editingVet ? 'Editar veterinaria' : 'Nueva veterinaria'}
        onClose={() => setVetFormOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveVet(event)} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {VET_FORM_FIELDS.map(([fieldKey, label]) => (
              <div key={fieldKey} className={fieldKey === 'notas' ? 'sm:col-span-2' : ''}>
                <label htmlFor={`vet-${fieldKey}`} className={ADMIN_LABEL_CLASS}>
                  {label}
                </label>
                {fieldKey === 'notas' ? (
                  <textarea
                    id={`vet-${fieldKey}`}
                    rows={2}
                    value={String(vetForm[fieldKey])}
                    onChange={(event) => setVetForm({ ...vetForm, [fieldKey]: event.target.value })}
                    className={ADMIN_TEXTAREA_CLASS}
                  />
                ) : (
                  <input
                    id={`vet-${fieldKey}`}
                    type="text"
                    required={fieldKey === 'nombre'}
                    value={String(vetForm[fieldKey])}
                    onChange={(event) => setVetForm({ ...vetForm, [fieldKey]: event.target.value })}
                    className={ADMIN_INPUT_CLASS}
                  />
                )}
              </div>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-ink">
            <input
              type="checkbox"
              checked={vetForm.detalle}
              onChange={(event) => setVetForm({ ...vetForm, detalle: event.target.checked })}
              className="admin-checkbox"
            />
            Llevamos el detalle de gastos de esta veterinaria
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setVetFormOpen(false)}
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
        isOpen={selectedVet !== null && movementForm === null && selectedMovement === null}
        title={selectedVet?.nombre || 'Veterinaria'}
        onClose={() => setSelectedVetId(null)}
        widthClass="max-w-3xl"
      >
        {selectedVet && (
          <div className="flex flex-col gap-4">
            {(() => {
              const summary = calcVet(selectedVet.id);
              return (
                <>
                  <div>{renderVetBalance(selectedVet.id)}</div>
                  <div className="grid gap-2 sm:grid-cols-4">
                    <div className={ADMIN_PANEL_CLASS}>
                      <p className="text-[11px] font-extrabold uppercase text-ink/55">Gastos</p>
                      <p className="font-display text-lg font-extrabold text-ink">
                        {formatMoney(summary.gastos)}
                      </p>
                    </div>
                    <div className={ADMIN_PANEL_CLASS}>
                      <p className="text-[11px] font-extrabold uppercase text-ink/55">Pagos</p>
                      <p className="font-display text-lg font-extrabold text-ink">
                        {formatMoney(summary.pagos)}
                      </p>
                    </div>
                    {summary.entregas > 0 && (
                      <div className={ADMIN_PANEL_CLASS}>
                        <p className="text-[11px] font-extrabold uppercase text-ink/55">
                          Entregas directas
                        </p>
                        <p className="font-display text-lg font-extrabold text-ink">
                          {formatMoney(summary.entregas)}
                        </p>
                      </div>
                    )}
                    {summary.notasCredito > 0 && (
                      <div className={ADMIN_PANEL_CLASS}>
                        <p className="text-[11px] font-extrabold uppercase text-ink/55">
                          Notas de crédito
                        </p>
                        <p className="font-display text-lg font-extrabold text-ink">
                          {formatMoney(summary.notasCredito)}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}

            {selectedVet.detalle && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openNewVetMovement(selectedVet.id, 'gasto')}
                  className={ADMIN_SMALL_BUTTON}
                >
                  + Gasto
                </button>
                <button
                  type="button"
                  onClick={() => openNewVetMovement(selectedVet.id, 'pago')}
                  className={ADMIN_SMALL_BUTTON}
                >
                  + Pago
                </button>
                <button
                  type="button"
                  onClick={() => openNewVetMovement(selectedVet.id, 'entrega')}
                  className={ADMIN_SMALL_BUTTON}
                >
                  + Entrega directa
                </button>
                <button
                  type="button"
                  onClick={() => openNewVetMovement(selectedVet.id, 'nc')}
                  className={ADMIN_SMALL_BUTTON}
                >
                  + Nota de crédito
                </button>
              </div>
            )}

            {unlinkedAccountPayments.length > 0 && (
              <div className="rounded-2xl bg-paper p-3">
                <p className="text-xs font-extrabold text-ink">
                  Pagos desde cuentas que no figuran en esta cuenta corriente
                </p>
                {unlinkedAccountPayments.map((movement) => (
                  <p key={movement.id} className="mt-1 text-xs font-semibold text-ink/70">
                    {formatDateKey(movement.fecha)} · {movement.concepto} ·{' '}
                    {formatMoney(movement.monto)}
                  </p>
                ))}
              </div>
            )}

            <div>
              <h3 className="mb-2 font-display text-lg font-extrabold text-ink">Movimientos</h3>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar animal, detalle, responsable…"
                className={`${ADMIN_INPUT_CLASS} mb-2`}
              />
              {filteredVetMovements.length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">Sin movimientos.</p>
              ) : (
                <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
                  {filteredVetMovements.map((movement) => {
                    const sign = movement.tipo === 'gasto' ? 1 : -1;
                    const animalName = movement.animalId
                      ? activeAnimals.find((animal) => animal.id === movement.animalId)?.name
                      : '';
                    return (
                      <button
                        key={movement.id}
                        type="button"
                        onClick={() => setSelectedMovementId(movement.id)}
                        className="flex items-center justify-between gap-2 rounded-2xl border-2 border-ink/5 bg-paper px-3 py-2 text-left text-sm font-semibold text-ink"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-extrabold">
                            {movement.tipo === 'gasto'
                              ? `${animalName || movement.animal || ''}${movement.animal || movement.animalId ? ' — ' : ''}${movement.detalle || 'Gasto'}`
                              : `${VET_MOVEMENT_LABELS[movement.tipo]}${movement.detalle ? `: ${movement.detalle}` : ''}`}
                          </span>
                          <span className="block text-[11px] text-ink/50">
                            {formatDateKey(movement.fecha)}
                            {movement.resp ? ` · ${movement.resp}` : ''}
                            {movement.doc ? ` · ${movement.doc}` : ''}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 font-display text-base font-extrabold ${
                            sign > 0 ? 'text-ink' : 'text-green-forest'
                          }`}
                        >
                          {sign > 0 ? '' : '− '}
                          {formatMoney(movement.monto)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <details className="rounded-2xl bg-paper p-3 text-sm font-semibold text-ink/70">
              <summary className="cursor-pointer font-extrabold text-ink">
                Datos de la veterinaria
              </summary>
              <dl className="mt-2 grid gap-1 sm:grid-cols-2">
                {VET_FORM_FIELDS.filter(([fieldKey]) => fieldKey !== 'nombre')
                  .map(([fieldKey, label]) => [label, String(selectedVet[fieldKey] || '')])
                  .filter(([, value]) => Boolean(value))
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
            </details>

            <div className="flex flex-wrap gap-2 border-t-2 border-ink/10 pt-3">
              <button
                type="button"
                onClick={() => openEditVet(selectedVet)}
                className={ADMIN_GHOST_BUTTON}
              >
                Editar datos
              </button>
              <button
                type="button"
                onClick={() => setVetToDelete(selectedVet)}
                className={ADMIN_DANGER_BUTTON}
              >
                Borrar veterinaria
              </button>
              <button
                type="button"
                onClick={() => setSelectedVetId(null)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={movementForm !== null}
        title={
          movementForm
            ? `${movementForm.mode === 'edit' ? 'Editar' : 'Nuevo'} ${VET_MOVEMENT_LABELS[movementForm.tipo].toLowerCase()}`
            : 'Movimiento'
        }
        onClose={() => setMovementForm(null)}
      >
        {movementForm && (
          <form
            onSubmit={(event) => void handleSaveVetMovement(event)}
            className="flex flex-col gap-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="vet-mv-amount" className={ADMIN_LABEL_CLASS}>
                  Monto ($)
                </label>
                <input
                  id="vet-mv-amount"
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={mvForm.monto}
                  onChange={(event) => setMvForm({ ...mvForm, monto: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="vet-mv-date" className={ADMIN_LABEL_CLASS}>
                  Fecha
                </label>
                <input
                  id="vet-mv-date"
                  type="date"
                  required
                  value={mvForm.fecha}
                  onChange={(event) => setMvForm({ ...mvForm, fecha: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
            {movementForm.tipo !== 'pago' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="vet-mv-animal" className={ADMIN_LABEL_CLASS}>
                    Animal
                  </label>
                  <input
                    id="vet-mv-animal"
                    type="text"
                    value={mvForm.animal}
                    onChange={(event) => setMvForm({ ...mvForm, animal: event.target.value })}
                    placeholder="Nombre o descripción"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="vet-mv-manager" className={ADMIN_LABEL_CLASS}>
                    Responsable
                  </label>
                  <input
                    id="vet-mv-manager"
                    type="text"
                    value={mvForm.resp}
                    onChange={(event) => setMvForm({ ...mvForm, resp: event.target.value })}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="vet-mv-detail" className={ADMIN_LABEL_CLASS}>
                Detalle
              </label>
              <input
                id="vet-mv-detail"
                type="text"
                value={mvForm.detalle}
                onChange={(event) => setMvForm({ ...mvForm, detalle: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vet-mv-case" className={ADMIN_LABEL_CLASS}>
                ¿Es de un caso de la app? (opcional)
              </label>
              <select
                id="vet-mv-case"
                value={mvForm.animalId}
                onChange={(event) => setMvForm({ ...mvForm, animalId: event.target.value })}
                className={ADMIN_SELECT_CLASS}
              >
                <option value="">Ninguno</option>
                {activeAnimals.map((animal) => (
                  <option key={animal.id} value={animal.id}>
                    {animal.name || 'Sin nombre'} ({animal.id})
                  </option>
                ))}
              </select>
            </div>
            {movementForm.tipo === 'gasto' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="vet-mv-liquid" className={ADMIN_LABEL_CLASS}>
                    Liquidación N°
                  </label>
                  <input
                    id="vet-mv-liquid"
                    type="text"
                    value={mvForm.liq}
                    onChange={(event) => setMvForm({ ...mvForm, liq: event.target.value })}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="vet-mv-doc" className={ADMIN_LABEL_CLASS}>
                    Factura o comprobante
                  </label>
                  <input
                    id="vet-mv-doc"
                    type="text"
                    value={mvForm.doc}
                    onChange={(event) => setMvForm({ ...mvForm, doc: event.target.value })}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
            )}
            {movementForm.tipo === 'pago' && (
              <>
                <div>
                  <label htmlFor="vet-mv-account" className={ADMIN_LABEL_CLASS}>
                    ¿De qué cuenta salió?
                  </label>
                  <select
                    id="vet-mv-account"
                    value={mvForm.cuentaId}
                    onChange={(event) => setMvForm({ ...mvForm, cuentaId: event.target.value })}
                    className={ADMIN_SELECT_CLASS}
                  >
                    <option value="">
                      De ninguna de nuestras cuentas (donación directa, remate…)
                    </option>
                    {accounts
                      .filter((account) => account.moneda !== 'USD')
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.nombre}
                        </option>
                      ))}
                  </select>
                </div>
                {!mvForm.cuentaId && (
                  <div>
                    <label htmlFor="vet-mv-origin" className={ADMIN_LABEL_CLASS}>
                      Origen (si no salió de una cuenta)
                    </label>
                    <input
                      id="vet-mv-origin"
                      type="text"
                      value={mvForm.origen}
                      onChange={(event) => setMvForm({ ...mvForm, origen: event.target.value })}
                      className={ADMIN_INPUT_CLASS}
                    />
                  </div>
                )}
              </>
            )}
            <div>
              <label htmlFor="vet-mv-notes" className={ADMIN_LABEL_CLASS}>
                Notas
              </label>
              <textarea
                id="vet-mv-notes"
                rows={2}
                value={mvForm.nota}
                onChange={(event) => setMvForm({ ...mvForm, nota: event.target.value })}
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovementForm(null)}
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
        isOpen={selectedMovement !== null}
        title={
          selectedMovement
            ? `${VET_MOVEMENT_LABELS[selectedMovement.tipo]} ${formatMoney(selectedMovement.monto)}`
            : 'Movimiento'
        }
        onClose={() => setSelectedMovementId(null)}
      >
        {selectedMovement && (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-2 sm:grid-cols-2">
              {[
                ['Veterinaria', sortedVets.find((vet) => vet.id === selectedMovement.vet)?.nombre],
                ['Fecha', formatDateKey(selectedMovement.fecha)],
                ['Animal', selectedMovement.animal],
                ['Responsable', selectedMovement.resp],
                ['Detalle', selectedMovement.detalle],
                ['Liquidación', selectedMovement.liq],
                ['Comprobante', selectedMovement.doc],
                ['Origen', selectedMovement.origen],
                ['Notas', selectedMovement.nota],
              ]
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-paper p-3">
                    <dt className="text-[11px] font-extrabold uppercase text-ink/50">{label}</dt>
                    <dd className="break-words text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
            </dl>
            {selectedMovement.animalId && (
              <Link
                href={`/plam-admin/animales/${selectedMovement.animalId}`}
                prefetch={false}
                className={ADMIN_SMALL_BUTTON}
              >
                Ver ficha del animal
              </Link>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => openEditVetMovement(selectedMovement)}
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

      <ConfirmDialog
        isOpen={movementToDelete !== null}
        title="Borrar movimiento"
        message="¿Seguro que querés borrar este movimiento de la cuenta corriente?"
        confirmText={isSaving ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDeleteVetMovement()}
        onCancel={() => setMovementToDelete(null)}
      />

      <ConfirmDialog
        isOpen={vetToDelete !== null}
        title="Borrar veterinaria"
        message={`¿Seguro que querés borrar “${vetToDelete?.nombre || ''}”?`}
        confirmText={isSaving ? 'Borrando…' : 'Borrar'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleDeleteVet()}
        onCancel={() => setVetToDelete(null)}
      />
    </section>
  );
}
