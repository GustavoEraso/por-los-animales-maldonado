'use client';

import { useMemo, useState } from 'react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/firebase';
import AdminDialog from '@/components/AdminDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirestoreCollection } from '@/hooks/useFirestoreCollection';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { handleToast } from '@/lib/handleToast';
import generateId from '@/lib/generateId';
import { formatMoney } from '@/lib/adminFormat';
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
import type { TazaType, TazaVentaType, UserType } from '@/types';
import { logger } from '@/lib/logger';

const PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Otro'];

interface DesignFormState {
  nombre: string;
  precio: string;
  ini: string;
}

const EMPTY_DESIGN_FORM: DesignFormState = { nombre: '', precio: '200', ini: '0' };

/**
 * Fundraiser cups section (designs stock + sales) inside Insumos.
 */
export default function TazasSection(): React.ReactElement {
  const { currentUser, checkIsAdmin } = useAuth();
  const isAdmin = checkIsAdmin();
  const [saleFilter, setSaleFilter] = useState<'todas' | 'sinpagar' | 'pagadas' | 'entregadas'>(
    'todas'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [sellDialogOpen, setSellDialogOpen] = useState<boolean>(false);
  const [saleForm, setSaleForm] = useState({
    dis: '',
    n: '1',
    monto: '',
    para: '',
    pagado: 'si',
    donde: 'Efectivo',
    dondeTxt: '',
    nota: '',
  });
  const [stockDialogOpen, setStockDialogOpen] = useState<boolean>(false);
  const [designForm, setDesignForm] = useState<DesignFormState>(EMPTY_DESIGN_FORM);
  const [stockValues, setStockValues] = useState<Record<string, string>>({});
  const [payDialogOpen, setPayDialogOpen] = useState<boolean>(false);
  const [payForm, setPayForm] = useState({
    cant: '1',
    donde: 'Efectivo',
    dondeTxt: '',
  });
  const [saleToCancel, setSaleToCancel] = useState<TazaVentaType | null>(null);
  const [isCanceling, setIsCanceling] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const { items: designs } = useFirestoreCollection<TazaType>('tazas', { limitCount: 100 });
  const { items: sales } = useFirestoreCollection<TazaVentaType>('tazaVentas', {
    limitCount: 500,
  });
  const { items: users } = useFirestoreCollection<UserType>('authorizedEmails', {
    limitCount: 200,
  });

  const myName = currentUser?.name || 'Una integrante';

  const userNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((user) => map.set(user.id, user.name || ''));
    return map;
  }, [users]);

  const sortedDesigns = useMemo(
    () =>
      [...designs].sort(
        (firstDesign, secondDesign) =>
          (firstDesign.orden || 0) - (secondDesign.orden || 0) ||
          String(firstDesign.nombre || '').localeCompare(String(secondDesign.nombre || ''))
      ),
    [designs]
  );

  const designNameById = useMemo(() => {
    const map = new Map<string, string>();
    designs.forEach((design) => map.set(design.id, design.nombre || 'Taza'));
    return map;
  }, [designs]);

  const soldByDesign = useMemo(() => {
    const map = new Map<string, number>();
    sales.forEach((sale) => {
      map.set(sale.dis, (map.get(sale.dis) || 0) + Number(sale.n || 0));
    });
    return map;
  }, [sales]);

  const remainingForDesign = (design: TazaType): number =>
    Math.max(0, Number(design.ini || 0) - (soldByDesign.get(design.id) || 0));

  const designName = (designId: string): string =>
    designs.find((design) => design.id === designId)?.nombre || 'Taza';

  const designPrice = (designId: string): number =>
    Number(designs.find((design) => design.id === designId)?.precio || 200);

  const saleAmount = (sale: TazaVentaType): number =>
    Number(sale.monto) || Number(sale.n || 0) * designPrice(sale.dis);

  const totalInitial = sortedDesigns.reduce((total, design) => total + Number(design.ini || 0), 0);
  const totalSold = sales.reduce((total, sale) => total + Number(sale.n || 0), 0);
  const unpaidSales = sales.filter((sale) => !sale.pagado);
  const unpaidCups = unpaidSales.reduce((total, sale) => total + Number(sale.n || 0), 0);
  const totalPaid = sales
    .filter((sale) => sale.pagado)
    .reduce((total, sale) => total + saleAmount(sale), 0);
  const totalUnpaid = unpaidSales.reduce((total, sale) => total + saleAmount(sale), 0);

  const selectedSale = selectedSaleId
    ? sales.find((sale) => sale.id === selectedSaleId) || null
    : null;

  const filteredSales = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return sales
      .filter((sale) => {
        if (saleFilter === 'todas') return true;
        if (saleFilter === 'sinpagar') return !sale.pagado;
        if (saleFilter === 'entregadas') return Boolean(sale.pagado && sale.entregada);
        return Boolean(sale.pagado && !sale.entregada);
      })
      .filter((sale) => {
        if (!queryText) return true;
        return [
          sale.para,
          sale.nota,
          designNameById.get(sale.dis) || 'Taza',
          sale.dondeNom || sale.dondeTxt || sale.donde,
          userNameByEmail.get(sale.a || ''),
        ]
          .join(' ')
          .toLowerCase()
          .includes(queryText);
      })
      .sort((firstSale, secondSale) => (secondSale.t || 0) - (firstSale.t || 0));
  }, [sales, saleFilter, searchQuery, designNameById, userNameByEmail]);

  const openSellDialog = (designId?: string): void => {
    const availableDesigns = sortedDesigns.filter((design) => remainingForDesign(design) > 0);
    if (availableDesigns.length === 0) {
      if (sortedDesigns.length === 0) {
        handleToast({
          type: 'warning',
          title: 'Primero cargá diseños',
          text: 'Un admin puede agregar los diseños de tazas.',
        });
        if (isAdmin) {
          setStockValues({});
          setDesignForm(EMPTY_DESIGN_FORM);
          setStockDialogOpen(true);
        }
      } else {
        handleToast({ type: 'warning', title: 'No quedan tazas', text: '' });
      }
      return;
    }
    const initialDesign =
      availableDesigns.find((design) => design.id === designId) || availableDesigns[0];
    setSaleForm({
      dis: initialDesign.id,
      n: '1',
      monto: String(designPrice(initialDesign.id)),
      para: '',
      pagado: 'si',
      donde: 'Efectivo',
      dondeTxt: '',
      nota: '',
    });
    setSellDialogOpen(true);
  };

  const handleSell = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!currentUser) return;
    const design = sortedDesigns.find((item) => item.id === saleForm.dis);
    if (!design) return;
    const quantity = Math.round(Number(saleForm.n) || 0);
    if (quantity < 1) {
      handleToast({ type: 'warning', title: 'Poné cuántas tazas', text: '' });
      return;
    }
    if (quantity > remainingForDesign(design)) {
      handleToast({
        type: 'warning',
        title: 'No hay stock suficiente',
        text: `De ese diseño quedan ${remainingForDesign(design)}.`,
      });
      return;
    }
    const recipient = saleForm.para.trim().slice(0, 120);
    if (!recipient) {
      handleToast({ type: 'warning', title: 'Falta para quién', text: 'Poné para quién es.' });
      return;
    }
    const paid = saleForm.pagado === 'si';
    if (paid && saleForm.donde === 'Otro' && !saleForm.dondeTxt.trim()) {
      handleToast({ type: 'warning', title: 'Falta el detalle', text: 'Contá dónde se pagó.' });
      return;
    }
    const now = Date.now();
    const amount = Number(saleForm.monto) || quantity * designPrice(design.id);
    setIsSaving(true);
    try {
      const saleId = generateId();
      const paymentLabel = saleForm.donde === 'Otro' ? saleForm.dondeTxt.trim() : saleForm.donde;
      await postFirestoreData({
        data: {
          dis: design.id,
          n: quantity,
          para: recipient,
          pagado: paid,
          donde: paid ? saleForm.donde : '',
          dondeTxt: paid && saleForm.donde === 'Otro' ? saleForm.dondeTxt.trim().slice(0, 80) : '',
          dondeNom: paid ? paymentLabel : '',
          monto: amount,
          nota: saleForm.nota.trim().slice(0, 300),
          a: currentUser.id,
          aName: currentUser.name,
          t: now,
          ...(paid ? { pA: currentUser.id, pName: currentUser.name, pT: now } : {}),
        },
        currentCollection: 'tazaVentas',
        id: saleId,
      });
      handleToast({ type: 'success', title: 'Venta registrada', text: '' });
      setSellDialogOpen(false);
    } catch (error) {
      logger({
        level: 'error',
        code: 'CREATE_TAZA_SALE_ERROR',
        message: 'Error creating cup sale:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkPaid = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!selectedSale || !currentUser) return;
    if (payForm.donde === 'Otro' && !payForm.dondeTxt.trim()) {
      handleToast({ type: 'warning', title: 'Falta el detalle', text: 'Contá dónde se pagó.' });
      return;
    }
    const totalCups = Number(selectedSale.n || 0);
    const paidCups = totalCups > 1 ? Math.round(Number(payForm.cant) || totalCups) : totalCups;
    if (totalCups > 1 && (paidCups < 1 || paidCups > totalCups)) {
      handleToast({
        type: 'warning',
        title: 'Cantidad inválida',
        text: `Poné entre 1 y ${totalCups}.`,
      });
      return;
    }
    const paymentLabel = payForm.donde === 'Otro' ? payForm.dondeTxt.trim() : payForm.donde;
    const paymentData = {
      pagado: true,
      donde: payForm.donde,
      dondeTxt: payForm.donde === 'Otro' ? payForm.dondeTxt.trim().slice(0, 80) : '',
      dondeNom: paymentLabel,
      pA: currentUser.id,
      pName: currentUser.name,
      pT: Date.now(),
    };
    setIsSaving(true);
    try {
      if (paidCups < totalCups) {
        const totalAmount = saleAmount(selectedSale);
        const remainingAmount = Math.round((totalAmount * (totalCups - paidCups)) / totalCups);
        await updateDoc(doc(db, 'tazaVentas', selectedSale.id), {
          n: totalCups - paidCups,
          monto: remainingAmount,
        });
        await postFirestoreData({
          data: {
            dis: selectedSale.dis,
            n: paidCups,
            para: selectedSale.para || '',
            monto: totalAmount - remainingAmount,
            nota: selectedSale.nota || '',
            a: selectedSale.a,
            aName: selectedSale.aName || '',
            t: selectedSale.t,
            ...paymentData,
          },
          currentCollection: 'tazaVentas',
          id: generateId(),
        });
        handleToast({
          type: 'success',
          title: `${paidCups} paga${paidCups === 1 ? '' : 's'} · faltan ${totalCups - paidCups}`,
          text: '',
        });
      } else {
        await updateDoc(doc(db, 'tazaVentas', selectedSale.id), paymentData);
        handleToast({ type: 'success', title: 'Marcada como pagada', text: '' });
      }
      setPayDialogOpen(false);
    } catch (error) {
      logger({
        level: 'error',
        code: 'MARK_TAZA_PAID_ERROR',
        message: 'Error marking cup sale as paid:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateSale = async (
    sale: TazaVentaType,
    patch: Record<string, unknown>
  ): Promise<void> => {
    try {
      await updateDoc(doc(db, 'tazaVentas', sale.id), patch);
    } catch (error) {
      logger({
        level: 'error',
        code: 'UPDATE_TAZA_SALE_ERROR',
        message: 'Error updating cup sale:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    }
  };

  const handleCancelSale = async (): Promise<void> => {
    if (!saleToCancel) return;
    setIsCanceling(true);
    try {
      await deleteDoc(doc(db, 'tazaVentas', saleToCancel.id));
      handleToast({ type: 'success', title: 'Venta anulada', text: '' });
      setSelectedSaleId(null);
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_TAZA_SALE_ERROR',
        message: 'Error deleting cup sale:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo anular', text: 'Intentá de nuevo.' });
    } finally {
      setIsCanceling(false);
      setSaleToCancel(null);
    }
  };

  const openStockDialog = (): void => {
    const initialValues: Record<string, string> = {};
    sortedDesigns.forEach((design) => {
      initialValues[design.id] = String(design.ini || 0);
    });
    setStockValues(initialValues);
    setDesignForm(EMPTY_DESIGN_FORM);
    setStockDialogOpen(true);
  };

  const handleSaveStock = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setIsSaving(true);
    try {
      for (const design of sortedDesigns) {
        const nextInitial = Math.round(Number(stockValues[design.id]) || 0);
        if (nextInitial < (soldByDesign.get(design.id) || 0)) {
          handleToast({
            type: 'warning',
            title: 'Cantidad inválida',
            text: `${design.nombre}: no puede ser menor que las vendidas.`,
          });
          setIsSaving(false);
          return;
        }
        if (nextInitial !== Number(design.ini || 0)) {
          await updateDoc(doc(db, 'tazas', design.id), { ini: nextInitial });
        }
      }
      if (designForm.nombre.trim()) {
        await postFirestoreData({
          data: {
            nombre: designForm.nombre.trim().slice(0, 60),
            precio: Math.max(0, Number(designForm.precio) || 200),
            ini: Math.max(0, Math.round(Number(designForm.ini) || 0)),
            orden: sortedDesigns.length + 1,
          },
          currentCollection: 'tazas',
          id: generateId(),
        });
      }
      handleToast({ type: 'success', title: 'Cantidades guardadas', text: '' });
      setStockDialogOpen(false);
    } catch (error) {
      logger({
        level: 'error',
        code: 'SAVE_TAZA_STOCK_ERROR',
        message: 'Error saving cup stock:',
        data: error,
      });
      handleToast({ type: 'error', title: 'No se pudo guardar', text: 'Intentá de nuevo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const saleFilters: Array<[typeof saleFilter, string, number]> = [
    ['todas', 'Todas', sales.length],
    ['sinpagar', 'Falta pagar', unpaidSales.length],
    [
      'pagadas',
      'Pagadas, falta entregar',
      sales.filter((sale) => sale.pagado && !sale.entregada).length,
    ],
    ['entregadas', 'Entregadas', sales.filter((sale) => sale.pagado && sale.entregada).length],
  ];

  return (
    <section className="flex max-w-5xl flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-ink/65">
          Tazas de fin de año. Cada vez que vendés, tocá “Vender”: baja el stock y queda anotado
          para quién, si se pagó y a dónde.
        </p>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button type="button" onClick={openStockDialog} className={ADMIN_GHOST_BUTTON}>
              ⚙️ Diseños y cantidades
            </button>
          )}
          <button type="button" onClick={() => openSellDialog()} className={ADMIN_PRIMARY_BUTTON}>
            − Vender
          </button>
        </div>
      </div>

      {sortedDesigns.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={ADMIN_PANEL_CLASS}>
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">Quedan</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink">
              {totalInitial - totalSold} de {totalInitial}
            </p>
          </div>
          <div className={ADMIN_PANEL_CLASS}>
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">Vendidas</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-green-forest">
              {totalSold}
            </p>
          </div>
          <div className={ADMIN_PANEL_CLASS}>
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">Cobrado</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-green-forest">
              {formatMoney(totalPaid)}
            </p>
          </div>
          <div className={ADMIN_PANEL_CLASS}>
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">
              Falta cobrar
            </p>
            <p
              className={`mt-1 font-display text-2xl font-extrabold ${
                unpaidCups > 0 ? 'text-signal' : 'text-green-forest'
              }`}
            >
              {unpaidCups > 0 ? formatMoney(totalUnpaid) : 'Nada'}
            </p>
            {unpaidCups > 0 && (
              <p className="text-[11px] font-semibold text-ink/55">
                {unpaidCups} taza{unpaidCups === 1 ? '' : 's'} en {unpaidSales.length} venta
                {unpaidSales.length === 1 ? '' : 's'}
              </p>
            )}
          </div>
        </div>
      )}

      {sortedDesigns.length === 0 ? (
        <div className="admin-empty">
          <p className="font-bold">Todavía no hay tazas cargadas.</p>
          <p className="text-xs">
            Un admin puede agregar los diseños desde “Diseños y cantidades”.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sortedDesigns.map((design) => {
            const remaining = remainingForDesign(design);
            return (
              <article
                key={design.id}
                className={`${ADMIN_CARD_CLASS} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                  remaining <= 0 ? 'opacity-70' : ''
                }`}
              >
                <div>
                  <h3 className="font-display text-lg font-extrabold text-ink">
                    ☕ {design.nombre}
                  </h3>
                  <p className="text-xs font-semibold text-ink/55">
                    {formatMoney(design.precio)} c/u · {soldByDesign.get(design.id) || 0} vendida
                    {soldByDesign.get(design.id) === 1 ? '' : 's'} de {design.ini || 0}
                    {remaining <= 0 ? ' · Agotada' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-center">
                    <p className="font-display text-xl font-extrabold text-ink">{remaining}</p>
                    <p className="text-[10px] font-semibold text-ink/50">quedan</p>
                  </div>
                  {remaining > 0 && (
                    <button
                      type="button"
                      onClick={() => openSellDialog(design.id)}
                      className={ADMIN_SMALL_BUTTON}
                    >
                      − Vender
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div>
        <h2 className="mb-2 font-display text-xl font-extrabold text-ink">Ventas</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {saleFilters.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSaleFilter(key)}
              aria-pressed={saleFilter === key}
              className={`${ADMIN_CHIP_CLASS} ${
                saleFilter === key
                  ? 'border-green-forest bg-green-forest text-paper-light'
                  : 'border-ink/15 bg-paper-light text-ink'
              } ${key === 'sinpagar' && count > 0 && saleFilter !== key ? 'border-signal text-signal' : ''}`}
            >
              {label} <span className="opacity-70">{count}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Buscar por nombre…"
          aria-label="Buscar ventas de tazas"
          className={`${ADMIN_INPUT_CLASS} mb-3`}
        />
        {filteredSales.length === 0 ? (
          <div className="admin-empty">
            <p className="font-bold">
              {sales.length
                ? 'No hay ventas con ese filtro.'
                : 'Todavía no se vendió ninguna taza.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredSales.map((sale) => (
              <button
                key={sale.id}
                type="button"
                onClick={() => setSelectedSaleId(sale.id)}
                className={`${ADMIN_CARD_CLASS} w-full text-left`}
              >
                <h3 className="font-display text-base font-extrabold text-ink">
                  {sale.n} × {designName(sale.dis)}
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-ink/65">
                  Para <strong>{sale.para || 'sin nombre'}</strong> ·{' '}
                  {formatMoney(saleAmount(sale))}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                  {sale.pagado ? (
                    <span className="rounded-full bg-green-forest/15 px-2 py-0.5 text-green-forest">
                      ✅ Pagó
                      {sale.dondeNom || sale.donde ? ` en ${sale.dondeNom || sale.donde}` : ''}
                    </span>
                  ) : (
                    <span className="rounded-full bg-signal/15 px-2 py-0.5 text-signal">
                      Falta pagar
                    </span>
                  )}
                  {sale.pagado &&
                    (sale.entregada ? (
                      <span className="rounded-full bg-green-forest/15 px-2 py-0.5 text-green-forest">
                        📦 Entregada
                      </span>
                    ) : (
                      <span className="rounded-full bg-paper px-2 py-0.5 text-ink/60">
                        Falta entregar
                      </span>
                    ))}
                  <span className="rounded-full bg-paper px-2 py-0.5 text-ink/55">
                    Vendió {sale.aName || userNameByEmail.get(sale.a) || sale.a}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <AdminDialog
        isOpen={sellDialogOpen}
        title="Vender taza"
        onClose={() => setSellDialogOpen(false)}
      >
        <form onSubmit={(event) => void handleSell(event)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="sale-design" className={ADMIN_LABEL_CLASS}>
              Diseño
            </label>
            <select
              id="sale-design"
              value={saleForm.dis}
              onChange={(event) => {
                const nextDesignId = event.target.value;
                setSaleForm({
                  ...saleForm,
                  dis: nextDesignId,
                  monto: String(
                    Math.max(0, Math.round(Number(saleForm.n) || 1)) * designPrice(nextDesignId)
                  ),
                });
              }}
              className={ADMIN_SELECT_CLASS}
            >
              {sortedDesigns
                .filter((design) => remainingForDesign(design) > 0)
                .map((design) => (
                  <option key={design.id} value={design.id}>
                    {design.nombre} (quedan {remainingForDesign(design)})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-quantity" className={ADMIN_LABEL_CLASS}>
                Cantidad
              </label>
              <input
                id="sale-quantity"
                type="number"
                min="1"
                step="1"
                required
                value={saleForm.n}
                onChange={(event) => {
                  const nextQuantity = event.target.value;
                  setSaleForm({
                    ...saleForm,
                    n: nextQuantity,
                    monto: String(
                      Math.max(0, Math.round(Number(nextQuantity) || 0)) * designPrice(saleForm.dis)
                    ),
                  });
                }}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sale-total" className={ADMIN_LABEL_CLASS}>
                Total ($)
              </label>
              <input
                id="sale-total"
                type="number"
                min="0"
                step="any"
                value={saleForm.monto}
                onChange={(event) => setSaleForm({ ...saleForm, monto: event.target.value })}
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="sale-recipient" className={ADMIN_LABEL_CLASS}>
              ¿Para quién?
            </label>
            <input
              id="sale-recipient"
              type="text"
              required
              value={saleForm.para}
              onChange={(event) => setSaleForm({ ...saleForm, para: event.target.value })}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <fieldset>
            <legend className={ADMIN_LABEL_CLASS}>¿Ya se pagó?</legend>
            <div className="mt-1 flex gap-3 text-sm font-extrabold text-ink">
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="sale-paid"
                  checked={saleForm.pagado === 'si'}
                  onChange={() => setSaleForm({ ...saleForm, pagado: 'si' })}
                />
                Sí
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="sale-paid"
                  checked={saleForm.pagado === 'no'}
                  onChange={() => setSaleForm({ ...saleForm, pagado: 'no' })}
                />
                Todavía no
              </label>
            </div>
          </fieldset>
          {saleForm.pagado === 'si' && (
            <>
              <div>
                <label htmlFor="sale-method" className={ADMIN_LABEL_CLASS}>
                  ¿A dónde se pagó?
                </label>
                <select
                  id="sale-method"
                  value={saleForm.donde}
                  onChange={(event) => setSaleForm({ ...saleForm, donde: event.target.value })}
                  className={ADMIN_SELECT_CLASS}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>
              {saleForm.donde === 'Otro' && (
                <div>
                  <label htmlFor="sale-method-other" className={ADMIN_LABEL_CLASS}>
                    ¿Dónde?
                  </label>
                  <input
                    id="sale-method-other"
                    type="text"
                    required
                    value={saleForm.dondeTxt}
                    onChange={(event) => setSaleForm({ ...saleForm, dondeTxt: event.target.value })}
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              )}
            </>
          )}
          <div>
            <label htmlFor="sale-note" className={ADMIN_LABEL_CLASS}>
              Nota (opcional)
            </label>
            <textarea
              id="sale-note"
              rows={2}
              value={saleForm.nota}
              onChange={(event) => setSaleForm({ ...saleForm, nota: event.target.value })}
              placeholder="Ej.: la retira el sábado en la feria"
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSellDialogOpen(false)}
              className={ADMIN_GHOST_BUTTON}
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
              {isSaving ? 'Guardando…' : 'Registrar venta'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        isOpen={selectedSale !== null}
        title={selectedSale ? `${selectedSale.n} × ${designName(selectedSale.dis)}` : 'Venta'}
        onClose={() => setSelectedSaleId(null)}
      >
        {selectedSale && (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-2 sm:grid-cols-2">
              {[
                ['Para', selectedSale.para],
                [
                  'Pago',
                  selectedSale.pagado
                    ? `✅ Pagó${selectedSale.dondeNom || selectedSale.donde ? ` en ${selectedSale.dondeNom || selectedSale.donde}` : ''}`
                    : 'Falta pagar',
                ],
                [
                  'Entrega',
                  selectedSale.pagado
                    ? selectedSale.entregada
                      ? '📦 Entregada · venta cerrada'
                      : 'Falta entregar'
                    : '',
                ],
                ['Monto', formatMoney(saleAmount(selectedSale))],
                ['Nota', selectedSale.nota],
                [
                  'Vendió',
                  `${selectedSale.aName || userNameByEmail.get(selectedSale.a) || selectedSale.a}`,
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

            {!selectedSale.pagado && (
              <button
                type="button"
                onClick={() => {
                  setPayForm({
                    cant: String(selectedSale.n || 1),
                    donde: 'Efectivo',
                    dondeTxt: '',
                  });
                  setPayDialogOpen(true);
                }}
                className={ADMIN_PRIMARY_BUTTON}
              >
                ✅ Marcar como pagada
              </button>
            )}
            {selectedSale.pagado && !selectedSale.entregada && (
              <button
                type="button"
                onClick={() =>
                  void handleUpdateSale(selectedSale, {
                    entregada: true,
                    eA: currentUser?.id || '',
                    eName: myName,
                    eT: Date.now(),
                  })
                }
                className={ADMIN_PRIMARY_BUTTON}
              >
                📦 Ya se entregó (cerrar venta)
              </button>
            )}
            <div className="flex flex-wrap gap-2">
              {selectedSale.pagado && selectedSale.entregada && (
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateSale(selectedSale, {
                      entregada: false,
                      eA: '',
                      eName: '',
                      eT: 0,
                    })
                  }
                  className={ADMIN_GHOST_BUTTON}
                >
                  Volver a “falta entregar”
                </button>
              )}
              {selectedSale.pagado && !selectedSale.entregada && (
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateSale(selectedSale, {
                      pagado: false,
                      donde: '',
                      dondeTxt: '',
                      dondeNom: '',
                      pA: '',
                      pName: '',
                      pT: 0,
                    })
                  }
                  className={ADMIN_GHOST_BUTTON}
                >
                  Volver a “falta pagar”
                </button>
              )}
              {(!selectedSale.entregada || isAdmin) && (
                <button
                  type="button"
                  onClick={() => setSaleToCancel(selectedSale)}
                  className={ADMIN_DANGER_BUTTON}
                >
                  Anular venta
                </button>
              )}
            </div>
          </div>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={payDialogOpen}
        title="Marcar como pagada"
        onClose={() => setPayDialogOpen(false)}
      >
        {selectedSale && (
          <form onSubmit={(event) => void handleMarkPaid(event)} className="flex flex-col gap-4">
            {Number(selectedSale.n || 0) > 1 && (
              <div>
                <label htmlFor="pay-quantity" className={ADMIN_LABEL_CLASS}>
                  ¿Cuántas pagaron? (de {selectedSale.n})
                </label>
                <input
                  id="pay-quantity"
                  type="number"
                  min="1"
                  max={selectedSale.n}
                  value={payForm.cant}
                  onChange={(event) => setPayForm({ ...payForm, cant: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
                <p className="mt-1 text-xs font-semibold text-ink/55">
                  Si pagaron solo algunas, esas pasan a “Pagadas” y el resto sigue en “Falta pagar”.
                </p>
              </div>
            )}
            <div>
              <label htmlFor="pay-method" className={ADMIN_LABEL_CLASS}>
                ¿A dónde se pagó?
              </label>
              <select
                id="pay-method"
                value={payForm.donde}
                onChange={(event) => setPayForm({ ...payForm, donde: event.target.value })}
                className={ADMIN_SELECT_CLASS}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>
            {payForm.donde === 'Otro' && (
              <div>
                <label htmlFor="pay-method-other" className={ADMIN_LABEL_CLASS}>
                  ¿Dónde?
                </label>
                <input
                  id="pay-method-other"
                  type="text"
                  required
                  value={payForm.dondeTxt}
                  onChange={(event) => setPayForm({ ...payForm, dondeTxt: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayDialogOpen(false)}
                className={ADMIN_GHOST_BUTTON}
              >
                Cancelar
              </button>
              <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
                {isSaving ? 'Guardando…' : '✅ Ya pagó'}
              </button>
            </div>
          </form>
        )}
      </AdminDialog>

      <AdminDialog
        isOpen={stockDialogOpen}
        title="Diseños y cantidades de tazas"
        onClose={() => setStockDialogOpen(false)}
      >
        <form onSubmit={(event) => void handleSaveStock(event)} className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink/65">
            Total de tazas que hubo de cada diseño (vendidas + las que quedan).
          </p>
          {sortedDesigns.length > 0 && (
            <div className="flex flex-col gap-2">
              {sortedDesigns.map((design) => (
                <label key={design.id} className="block">
                  <span className={ADMIN_LABEL_CLASS}>
                    {design.nombre} ({soldByDesign.get(design.id) || 0} vendidas)
                  </span>
                  <input
                    type="number"
                    min={soldByDesign.get(design.id) || 0}
                    step="1"
                    value={stockValues[design.id] ?? String(design.ini || 0)}
                    onChange={(event) =>
                      setStockValues((previous) => ({
                        ...previous,
                        [design.id]: event.target.value,
                      }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </label>
              ))}
            </div>
          )}
          <div className="rounded-2xl border-2 border-ink/10 bg-paper p-3">
            <h3 className="font-display text-lg font-extrabold text-ink">Agregar diseño</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="design-name" className={ADMIN_LABEL_CLASS}>
                  Nombre
                </label>
                <input
                  id="design-name"
                  type="text"
                  value={designForm.nombre}
                  onChange={(event) => setDesignForm({ ...designForm, nombre: event.target.value })}
                  placeholder="Ej.: Taza PLAM"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="design-price" className={ADMIN_LABEL_CLASS}>
                  Precio ($)
                </label>
                <input
                  id="design-price"
                  type="number"
                  min="0"
                  value={designForm.precio}
                  onChange={(event) => setDesignForm({ ...designForm, precio: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="design-stock" className={ADMIN_LABEL_CLASS}>
                  Cantidad total
                </label>
                <input
                  id="design-stock"
                  type="number"
                  min="0"
                  value={designForm.ini}
                  onChange={(event) => setDesignForm({ ...designForm, ini: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStockDialogOpen(false)}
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

      <ConfirmDialog
        isOpen={saleToCancel !== null}
        title="Anular venta"
        message="¿Anular esta venta? La taza vuelve al stock."
        confirmText={isCanceling ? 'Anulando…' : 'Anular'}
        cancelText="Cancelar"
        variant="danger"
        onConfirm={() => void handleCancelSale()}
        onCancel={() => setSaleToCancel(null)}
      />
    </section>
  );
}
