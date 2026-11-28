'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { gsap } from 'gsap/dist/gsap';
import Chart from '@/components/Chart';
import { Animal, DashboardAnalyticsData, UserType } from '@/types';
import {
  generateActiveAnimalsChartData,
  generateTransactionsByUserData,
  generateAnimalsInOutData,
  generateAnimalStatusData,
  generateTransactionsByUserFromAggregates,
  generateAnimalsInOutFromAggregates,
  generateActiveAnimalsFromAggregates,
} from '@/lib/animalFilters';
import { getTransactionLabel } from '@/lib/constants/animalLabels';
import { createTimestamp } from '@/lib/dateUtils';
import SmartLink from '@/lib/SmartLink';
import { getButtonClass } from '@/lib/uiStyles';
import { CHART_COLORS } from '@/lib/chartColors';
import { HeartIcon, PetsIcon } from '@/components/Icons';

// ─── Preset configuration ────────────────────────────────
const variantStyles = {
  primary: getButtonClass('primary', 'min-h-10 px-4 py-2 text-sm'),
  secondary: getButtonClass('secondary', 'min-h-10 px-4 py-2 text-sm'),
} as const;

/** Available time period preset keys */
type PresetKey = '7d' | '30d' | '3m' | '6m' | '1a';

/** Preset definitions with display labels and time range values */
const PRESETS: { key: PresetKey; label: string; days?: number; months?: number }[] = [
  { key: '7d', label: '7 días', days: 7 },
  { key: '30d', label: '30 días', days: 30 },
  { key: '3m', label: '3 meses', months: 3 },
  { key: '6m', label: '6 meses', months: 6 },
  { key: '1a', label: '1 año', months: 12 },
];

/** Short presets use filtered recentTransactions; long presets use monthly aggregates */
function isShortPreset(key: PresetKey): boolean {
  return key === '7d' || key === '30d';
}

/** Get the configuration for a specific preset key */
function getPresetConfig(key: PresetKey): { days?: number; months?: number } {
  const preset = PRESETS.find((p) => p.key === key);
  return { days: preset?.days, months: preset?.months };
}

/**
 * Returns an array of YYYY-MM keys for the last N months (including current).
 * Used for long preset stat card calculations.
 */
function getMonthKeys(months: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    keys.push(`${year}-${month}`);
  }
  return keys;
}

// ─── Chart data types ────────────────────────────────────

/** Shape of all chart datasets used in the dashboard */
interface ChartDataState {
  activeAnimals: { label: string; value: number }[];
  transactionsByUser: { name: string; value: number }[];
  animalsInOut: { label: string; datasets: { name: string; value: number }[] }[];
  status: { name: string; value: number }[];
}

interface DashboardContentProps {
  initialAnimals: Animal[];
  initialUsers: UserType[];
  initialAnalytics: DashboardAnalyticsData | null;
}

/**
 * Client-side interactive content for the admin dashboard.
 * Receives pre-fetched data from the Server Component including cached analytics.
 * Uses preset period filters (7d, 30d, 3m, 6m, 1a) instead of date inputs.
 *
 * - Short presets (7d, 30d): filter recentTransactions from analytics
 * - Long presets (3m, 6m, 1a): use monthly aggregates from analytics
 * - "Ver Detalles" loads full transaction on-demand via getFullTransaction (client-side auth)
 */
export default function DashboardContent({
  initialAnimals,
  initialUsers,
  initialAnalytics,
}: DashboardContentProps): React.ReactNode {
  const cardsRef = useRef<HTMLDivElement>(null);
  const selectorRef = useRef<HTMLDivElement>(null);

  const [activePreset, setActivePreset] = useState<PresetKey>('7d');

  // Status chart data (independent of time preset — depends only on current animal status)
  const statusData = useMemo(
    () => generateAnimalStatusData({ animals: initialAnimals }),
    [initialAnimals]
  );

  // Chart data computed from active preset
  const chartData = useMemo((): ChartDataState => {
    if (!initialAnalytics) {
      return { activeAnimals: [], transactionsByUser: [], animalsInOut: [], status: statusData };
    }

    if (isShortPreset(activePreset)) {
      // Short presets: filter recentTransactions then use existing chart functions
      const { days } = getPresetConfig(activePreset);
      const daysValue = days ?? 7;
      const now = createTimestamp();
      const cutoff = now - daysValue * 24 * 60 * 60 * 1000;
      const filtered = initialAnalytics.recentTransactions.filter((tx) => tx.date >= cutoff);

      let dayInterval = 30;
      if (daysValue < 7) dayInterval = 1;
      else if (daysValue < 15) dayInterval = 2;
      else if (daysValue < 30) dayInterval = 5;
      else if (daysValue < 60) dayInterval = 10;

      return {
        activeAnimals: generateActiveAnimalsChartData({
          animals: initialAnimals,
          transactions: filtered,
          startDate: cutoff,
          endDate: now,
          dayInterval,
        }),
        transactionsByUser: generateTransactionsByUserData({
          transactions: filtered,
          users: initialUsers,
          months: Math.ceil(daysValue / 30),
        }),
        animalsInOut: generateAnimalsInOutData({
          animals: initialAnimals,
          transactions: filtered,
          startDate: cutoff,
          endDate: now,
          dayInterval,
        }),
        status: statusData,
      };
    }

    // Long presets: use monthly aggregates (no client-side Firestore reads)
    const { months } = getPresetConfig(activePreset);
    const monthsValue = months ?? 3;

    return {
      activeAnimals: generateActiveAnimalsFromAggregates({
        animals: initialAnimals,
        monthly: initialAnalytics.monthly,
        months: monthsValue,
      }),
      transactionsByUser: generateTransactionsByUserFromAggregates({
        monthly: initialAnalytics.monthly,
        users: initialUsers,
        months: monthsValue,
      }),
      animalsInOut: generateAnimalsInOutFromAggregates({
        animals: initialAnimals,
        monthly: initialAnalytics.monthly,
        months: monthsValue,
      }),
      status: statusData,
    };
  }, [activePreset, initialAnalytics, initialAnimals, initialUsers, statusData]);

  // Summary statistics for stat cards
  const { totalAnimals, adoptedAnimals, availableAnimals } = useMemo(() => {
    const available = initialAnimals.filter((a) => a.status !== 'adoptado' && a.isAvailable).length;

    if (!initialAnalytics) {
      return { totalAnimals: 0, adoptedAnimals: 0, availableAnimals: available };
    }

    if (isShortPreset(activePreset)) {
      const { days } = getPresetConfig(activePreset);
      const daysValue = days ?? 7;
      const cutoff = createTimestamp() - daysValue * 24 * 60 * 60 * 1000;
      const filtered = initialAnalytics.recentTransactions.filter((tx) => tx.date >= cutoff);

      // Animal IDs with activity in period + animals created in period
      const animalIds = new Set(filtered.map((tx) => tx.id));
      initialAnimals.forEach((animal) => {
        if (new Date(animal.waitingSince).getTime() >= cutoff) {
          animalIds.add(animal.id);
        }
      });

      // Count adoptions from transactions (initialAnimals excludes adopted animals)
      const adoptedIds = new Set(
        filtered.filter((tx) => tx.status === 'adoptado').map((tx) => tx.id)
      );

      return {
        totalAnimals: animalIds.size,
        adoptedAnimals: adoptedIds.size,
        availableAnimals: available,
      };
    }

    // Long presets: use monthly aggregate IDs
    const { months } = getPresetConfig(activePreset);
    const monthsValue = months ?? 3;
    const keys = getMonthKeys(monthsValue);

    const allAnimalIds = new Set<string>();
    const adoptedIds = new Set<string>();

    keys.forEach((key) => {
      const agg = initialAnalytics.monthly[key];
      if (!agg) return;
      agg.animalIdsWithTx.forEach((id) => allAnimalIds.add(id));
      agg.adoptedAnimalIds.forEach((id) => adoptedIds.add(id));
    });

    return {
      totalAnimals: allAnimalIds.size,
      adoptedAnimals: adoptedIds.size,
      availableAnimals: available,
    };
  }, [activePreset, initialAnalytics, initialAnimals]);

  // GSAP entrance animations
  useEffect(() => {
    const tl = gsap.timeline();

    if (selectorRef.current) {
      tl.fromTo(
        selectorRef.current,
        { opacity: 0, y: -30, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.2)' }
      );
    }

    if (cardsRef.current) {
      const cards = cardsRef.current.children;
      tl.fromTo(
        cards,
        { opacity: 0, y: 50, scale: 0.8 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.8,
          stagger: 0.15,
          ease: 'back.out(1.7)',
        },
        '-=0.3'
      );
    }
  }, []);

  return (
    <div className="admin-page">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header ref={selectorRef} className="admin-page-header opacity-0">
          <div className="min-w-0">
            <span className="admin-eyebrow">Panel</span>
            <h1 className="admin-title mt-2">Dashboard</h1>
            <p className="admin-subtitle">
              Resumen de la actividad, las adopciones y los movimientos del refugio.
            </p>
          </div>

          <div className="admin-toolbar w-full sm:w-auto">
            <span className="px-1 text-[11px] font-extrabold uppercase tracking-wide text-ink/50">
              Período
            </span>
            {PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => setActivePreset(preset.key)}
                aria-pressed={activePreset === preset.key}
                className={
                  activePreset === preset.key ? variantStyles.primary : variantStyles.secondary
                }
              >
                {preset.label}
              </button>
            ))}
          </div>
        </header>

        <div ref={cardsRef} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <article className="admin-panel flex items-start gap-4 p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-paper-light bg-green-dark text-paper-light shadow-sticker-sm">
              <PetsIcon size={24} title="Animales" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink/55">
                Total animales
              </p>
              <p className="mt-1 font-display text-5xl font-extrabold leading-none text-ink">
                {totalAnimals}
              </p>
              <p className="mt-2 text-xs font-semibold leading-snug text-ink/60">
                En el período seleccionado
              </p>
            </div>
          </article>

          <article className="admin-panel flex items-start gap-4 p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-paper-light bg-sun text-ink shadow-sticker-sm">
              <HeartIcon size={24} title="Adoptados" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink/55">
                Adoptados
              </p>
              <p className="mt-1 font-display text-5xl font-extrabold leading-none text-ink">
                {adoptedAnimals}
              </p>
              <p className="mt-2 text-xs font-semibold leading-snug text-ink/60">
                Con familia en este período
              </p>
            </div>
          </article>

          <article className="admin-panel flex items-start gap-4 p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-paper-light bg-green-forest text-paper-light shadow-sticker-sm">
              <PetsIcon size={24} title="Disponibles" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink/55">
                Disponibles
              </p>
              <p className="mt-1 font-display text-5xl font-extrabold leading-none text-ink">
                {availableAnimals}
              </p>
              <p className="mt-2 text-xs font-semibold leading-snug text-ink/60">
                Buscando hogar actualmente
              </p>
            </div>
          </article>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="admin-panel p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-ink">Animales activos</h2>
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
                Período seleccionado
              </span>
            </div>
            {chartData.activeAnimals.length > 0 ? (
              <Chart type="line" data={chartData.activeAnimals} colors={[CHART_COLORS.sun]} />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-sticker border-2 border-dashed border-ink/15 bg-paper text-sm font-semibold text-ink/55">
                No hay datos disponibles
              </div>
            )}
          </section>

          <section className="admin-panel p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-ink">
                Transacciones por usuario
              </h2>
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
                Período seleccionado
              </span>
            </div>
            {chartData.transactionsByUser.length > 0 ? (
              <Chart
                type="pie"
                data={chartData.transactionsByUser}
                colors={[CHART_COLORS.signal, CHART_COLORS.greenForest, CHART_COLORS.sun]}
              />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-sticker border-2 border-dashed border-ink/15 bg-paper text-sm font-semibold text-ink/55">
                No hay datos disponibles
              </div>
            )}
          </section>

          <section className="admin-panel row-span-2 p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-ink">Últimos eventos</h2>
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
                Actividad reciente
              </span>
            </div>

            <div className="flex max-h-[760px] flex-col gap-3 overflow-y-auto pr-1">
              {initialAnalytics && initialAnalytics.recentTransactions.length > 0 ? (
                initialAnalytics.recentTransactions.slice(0, 5).map((tx) => {
                  const user = initialUsers.find((u) => u.id === tx.modifiedBy);
                  const date = new Date(tx.date).toLocaleDateString('es-UY', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour12: false,
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });

                  return (
                    <article
                      key={tx.transactionId}
                      className="rounded-2xl border-2 border-ink/10 bg-paper p-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={tx.img?.imgUrl || '/logo300.webp'}
                          alt={tx.img?.imgAlt || 'Imagen del animal'}
                          className="h-14 w-14 shrink-0 rounded-full border-2 border-paper-light object-cover object-center shadow-sticker-sm"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-lg font-extrabold leading-tight text-ink">
                              {tx.name}
                            </p>
                            {tx.transactionType && (
                              <span className="admin-badge bg-sun text-ink">
                                {getTransactionLabel(tx.transactionType)}
                              </span>
                            )}
                            {tx.isExternal && (
                              <span className="admin-badge bg-ink text-paper-light">
                                Caso externo
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-xs font-semibold text-ink/60">
                            {date} hs · {user?.name ?? tx.modifiedBy.split('@')[0]}
                          </p>

                          {!tx.isExternal && (
                            <SmartLink
                              href={`/plam-admin/animales/${tx.id}#linea-del-tiempo`}
                              prefetch={false}
                              variant="secondary"
                              className="mt-2 min-h-9 px-3 py-1.5 text-xs"
                            >
                              Ver detalle
                              <span aria-hidden="true">→</span>
                            </SmartLink>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="flex h-64 items-center justify-center rounded-sticker border-2 border-dashed border-ink/15 bg-paper text-sm font-semibold text-ink/55">
                  No hay datos disponibles
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-center">
              <SmartLink
                href="/plam-admin/animales/linea-tiempo"
                variant="primary"
                className="min-h-10 px-4 py-2 text-sm"
              >
                Ver todos los eventos
                <span aria-hidden="true">→</span>
              </SmartLink>
            </div>
          </section>

          <section className="admin-panel p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-ink">Estado de animales</h2>
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
                Estado actual
              </span>
            </div>
            {chartData.status.length > 0 ? (
              <Chart
                type="pie"
                data={chartData.status}
                colors={[
                  CHART_COLORS.greenForest,
                  CHART_COLORS.sun,
                  CHART_COLORS.signal,
                  CHART_COLORS.greenDark,
                ]}
              />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-sticker border-2 border-dashed border-ink/15 bg-paper text-sm font-semibold text-ink/55">
                No hay datos disponibles
              </div>
            )}
          </section>

          <section className="admin-panel p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-ink">
                Nuevos ingresos vs adopciones
              </h2>
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
                Período seleccionado
              </span>
            </div>
            {chartData.animalsInOut.length > 0 ? (
              <Chart
                type="line"
                data={chartData.animalsInOut}
                colors={[CHART_COLORS.signal, CHART_COLORS.greenForest]}
              />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-sticker border-2 border-dashed border-ink/15 bg-paper text-sm font-semibold text-ink/55">
                No hay datos disponibles
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
