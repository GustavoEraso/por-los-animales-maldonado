import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import Hero from '@/components/Hero';
import Loader from '@/components/Loader';
import Pagination from '@/components/Pagination';
import AdoptionCard from '@/components/AdoptionCard';
import SectionHeading from '@/components/ui/SectionHeading';
import SmartLink from '@/lib/SmartLink';
import { getDashboardAnalyticsData } from '@/lib/data/dashboardAnalytics';
import {
  ADOPTIONS_PAGE_SIZE,
  countUniqueAdoptedAnimals,
  formatAdoptionMonth,
  getAdoptionMonthOptions,
  getAdoptionsForMonth,
  getRecentAdoptions,
  paginateAdoptions,
} from '@/lib/adoptions/entries';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Adoptados',
  description: `Historias de perros y gatos que encontraron un hogar con ${SITE_NAME} en Maldonado, Uruguay.`,
  alternates: {
    canonical: `${SITE_URL}/adopta/adoptados`,
  },
  openGraph: {
    title: 'Adoptados 🐾',
    description:
      'Conocé las historias de los animales que encontraron una familia a través de Por los Animales Maldonado.',
    url: `${SITE_URL}/adopta/adoptados`,
    images: [
      {
        url: `${SITE_URL}/og/cachorritos.jpg`,
        width: 1200,
        height: 630,
        alt: 'Animales adoptados',
      },
    ],
    type: 'website',
  },
};

interface AdoptadosPageProps {
  searchParams: Promise<{
    mes?: string;
    pagina?: string;
  }>;
}

/**
 * Builds the month selector URL preserving the selected month.
 *
 * @param monthKey - Month in YYYY-MM format
 * @param page - Optional page number
 * @returns The public adopters page URL
 */
function buildAdoptadosUrl(monthKey: string, page = 1): string {
  const params = new URLSearchParams({ mes: monthKey });

  if (page > 1) params.set('pagina', String(page));

  return `/adopta/adoptados?${params.toString()}`;
}

/**
 * Empty state shown when the analytics summary has no enriched adoptions.
 *
 * @returns The empty-state page content
 */
function EmptyAdoptions(): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Hero
        imgURL="/perro-amarillo-feliz.webp"
        imgAlt="Perro rescatado sonriendo"
        title="Adoptados"
      />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-sticker-lg border-4 border-paper-light bg-paper-light p-8 text-center shadow-sticker">
          <p className="font-display text-3xl font-extrabold text-ink">
            Todavía no hay adopciones registradas.
          </p>
          <p className="mt-3 text-sm font-semibold leading-relaxed text-ink/70">
            Cuando se registren nuevas adopciones, sus historias van a aparecer acá.
          </p>
          <SmartLink href="/adopta" variant="primary" className="mt-6 w-fit">
            Conocé los animales en adopción
            <span aria-hidden="true">→</span>
          </SmartLink>
        </div>
      </main>
    </div>
  );
}

/**
 * Server-rendered content for the adopted animals page.
 *
 * @param props.searchParams - Selected month and page
 * @returns The page content
 */
async function AdoptadosContent({ searchParams }: AdoptadosPageProps): Promise<React.ReactElement> {
  const params = await searchParams;
  const analytics = await getDashboardAnalyticsData();

  if (!analytics) return <EmptyAdoptions />;

  const monthOptions = getAdoptionMonthOptions(analytics.monthly);
  const selectedMonth =
    monthOptions.find((option) => option.value === params.mes) ?? monthOptions[0];

  if (!selectedMonth) return <EmptyAdoptions />;

  const monthAdoptions = getAdoptionsForMonth(analytics.monthly, selectedMonth.value);
  const requestedPage = Number.parseInt(params.pagina ?? '1', 10);
  const pagination = paginateAdoptions(monthAdoptions, requestedPage, ADOPTIONS_PAGE_SIZE);
  const uniqueAdoptedAnimals = countUniqueAdoptedAnimals(analytics.monthly);
  const latestAdoption = getRecentAdoptions(analytics.monthly, 1)[0];

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Hero
        imgURL="/perro-amarillo-feliz.webp"
        imgAlt="Perro rescatado sonriendo"
        title="Adoptados"
        enableShare
      />

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-8">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <article className="rounded-sticker border-4 border-paper-light bg-paper-light p-5 shadow-sticker">
            <p className="font-display text-4xl font-extrabold leading-none text-ink">
              {uniqueAdoptedAnimals.toLocaleString('es-UY')}
            </p>
            <p className="mt-2 text-[11px] font-extrabold uppercase tracking-wide text-ink/55">
              Animales adoptados
            </p>
          </article>
          <article className="rounded-sticker border-4 border-paper-light bg-paper-light p-5 shadow-sticker">
            <p className="font-display text-4xl font-extrabold leading-none text-ink">
              {monthOptions.length}
            </p>
            <p className="mt-2 text-[11px] font-extrabold uppercase tracking-wide text-ink/55">
              Meses con historias
            </p>
          </article>
          <article className="rounded-sticker border-4 border-paper-light bg-sun p-5 shadow-sticker">
            <p className="font-display text-2xl font-extrabold leading-tight text-ink">
              {latestAdoption ? formatAdoptionMonth(latestAdoption.monthKey) : '—'}
            </p>
            <p className="mt-2 text-[11px] font-extrabold uppercase tracking-wide text-ink/60">
              Última adopción
            </p>
          </article>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeading
            eyebrow="Historias"
            title="Elegí un mes"
            description="Cada mes guarda los animales que encontraron una familia."
          />

          <div className="flex flex-wrap gap-2">
            {monthOptions.map((option) => {
              const isActive = option.value === selectedMonth.value;

              return (
                <Link
                  key={option.value}
                  href={buildAdoptadosUrl(option.value)}
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide shadow-sticker-sm transition-all hover:-translate-y-0.5 ${
                    isActive
                      ? 'border-paper-light bg-signal text-paper-light'
                      : 'border-ink/10 bg-paper-light text-ink hover:bg-sun'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {option.label}
                  <span className={isActive ? 'text-paper-light/70' : 'text-ink/45'}>
                    ({option.count})
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading
              eyebrow="Adoptados"
              title={selectedMonth.label}
              description={`${pagination.total} ${
                pagination.total === 1 ? 'historia' : 'historias'
              } en este mes.`}
            />
          </div>

          {pagination.items.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {pagination.items.map((adoption, index) => (
                <AdoptionCard
                  key={`${adoption.monthKey}-${adoption.animalId}-${index}`}
                  adoption={adoption}
                  priority={index < 4}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-sticker-lg border-4 border-paper-light bg-paper-light p-8 text-center shadow-sticker">
              <p className="font-display text-2xl font-extrabold text-ink">
                No hay adopciones en este mes.
              </p>
              <p className="mt-2 text-sm font-semibold text-ink/60">
                Probá con otro mes del selector.
              </p>
            </div>
          )}

          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={ADOPTIONS_PAGE_SIZE}
          />
        </section>

        <section className="flex flex-col items-start justify-between gap-4 rounded-sticker-lg border-4 border-paper-light bg-sun p-6 shadow-sticker sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="handwritten text-3xl leading-tight text-ink">
              ¿Querés ser la próxima historia?
            </p>
            <p className="mt-1 text-sm font-semibold text-ink/65">
              Hay animales esperando una familia en Maldonado.
            </p>
          </div>
          <SmartLink href="/adopta" variant="primary" className="w-fit">
            Quiero adoptar
            <span aria-hidden="true">→</span>
          </SmartLink>
        </section>
      </main>
    </div>
  );
}

/**
 * Fallback shown while the page resolves search params and cached analytics.
 *
 * @returns The loading state
 */
function AdoptadosFallback(): React.ReactElement {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-paper">
      <Loader />
    </div>
  );
}

/**
 * Public page listing adopted animals grouped by month.
 *
 * @example
 * // Accessed via /adopta/adoptados
 */
export default function AdoptadosPage({ searchParams }: AdoptadosPageProps): React.ReactElement {
  return (
    <Suspense fallback={<AdoptadosFallback />}>
      <AdoptadosContent searchParams={searchParams} />
    </Suspense>
  );
}
