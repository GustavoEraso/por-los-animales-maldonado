import type { Metadata } from 'next';
import Image from 'next/image';
import HeroCarrousel from '@/components/HeroCarrousel';
import Card from '@/components/Card';
import RevealSection from '@/components/RevealSection';
import LogoCarousel from '@/components/LogoCarousel';
import ImpactoBanner from '@/components/ImpactoBanner';
import JsonLd from '@/components/JsonLd';
import Marquee from '@/components/ui/Marquee';
import SectionHeading from '@/components/ui/SectionHeading';
import Sticker from '@/components/ui/Sticker';
import StickerText from '@/components/ui/StickerText';
import ActionPanel from '@/components/ui/ActionPanel';
import AdoptionCarousel from '@/components/AdoptionCarousel';
import { getRecentAdoptions } from '@/lib/adoptions/entries';
import SmartLink from '@/lib/SmartLink';
import {
  FacebookIcon,
  HeartIcon,
  InstagramIcon,
  PetsIcon,
  StarIcon,
  UserIcon,
} from '@/components/Icons';
import { getSponsorsData, getCarouselsForPlace } from '@/lib/data/sponsors';
import { getBannersData } from '@/lib/data/banners';
import { getAnimalsData } from '@/lib/data/animals';
import { getDashboardAnalyticsData } from '@/lib/data/dashboardAnalytics';
import { SITE_URL, SITE_NAME } from '@/lib/site';
import type { SponsorType } from '@/types';

const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logo300.webp`,
  sameAs: [
    'https://www.facebook.com/PorLosAnimalesMaldonado',
    'https://www.instagram.com/porlosanimales_maldonado/',
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'porlosanimalesmaldo@gmail.com',
    contactType: 'customer service',
    areaServed: 'Maldonado, Uruguay',
    availableLanguage: 'Spanish',
  },
};

/**
 * Estimated adoptions completed before the digital record started (pre-2025).
 * It is added to the registered total so the historical figure keeps growing
 * with every new adoption entered in the admin panel.
 */
const HISTORICAL_ADOPTIONS_ESTIMATE = 6500;

/**
 * Builds the YYYY-MM keys for the twelve months ending at the provided month.
 * It does not read the current time, so the page stays cacheable.
 *
 * @param latestMonthKey - Latest month with registered activity (YYYY-MM)
 * @returns Month keys ordered from oldest to newest
 */
function getLastTwelveMonthKeys(latestMonthKey: string): string[] {
  const [latestYear, latestMonth] = latestMonthKey.split('-').map(Number);

  if (!Number.isFinite(latestYear) || !Number.isFinite(latestMonth)) {
    return [];
  }

  const latestMonthIndex = latestYear * 12 + (latestMonth - 1);
  const monthKeys: string[] = [];

  for (let monthOffset = 11; monthOffset >= 0; monthOffset -= 1) {
    const monthIndex = latestMonthIndex - monthOffset;
    const year = Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    monthKeys.push(`${year}-${String(month).padStart(2, '0')}`);
  }

  return monthKeys;
}

export const generateMetadata = (): Metadata => {
  return {
    title: { absolute: SITE_NAME },
    description:
      'Grupo de rescatistas independientes en Maldonado, Uruguay. Perros y gatos en adopción, hogares transitorios, traslados solidarios, donaciones y castraciones.',
    alternates: {
      canonical: SITE_URL,
    },
    openGraph: {
      url: SITE_URL,
    },
  };
};

export default async function Home() {
  const [banners, sponsors, carousels, animals, analytics] = await Promise.all([
    getBannersData(),
    getSponsorsData(),
    getCarouselsForPlace('home'),
    getAnimalsData(),
    getDashboardAnalyticsData(),
  ]);

  const sponsorMap = new Map(sponsors.map((sponsor) => [sponsor.id, sponsor]));

  const adoptableAnimalsTotal = animals.filter(
    (animal) =>
      animal.status !== 'adoptado' && animal.status !== 'fallecido' && animal.isAvailable !== false
  );
  const adoptableAnimals = adoptableAnimalsTotal.slice(0, 6);

  const adoptionTotal = analytics
    ? Object.values(analytics.monthly).reduce((total, month) => total + month.adoptionCount, 0)
    : 0;

  const analyticsMonthKeys = analytics ? Object.keys(analytics.monthly).sort() : [];
  const latestAnalyticsMonthKey =
    analyticsMonthKeys.length > 0 ? analyticsMonthKeys[analyticsMonthKeys.length - 1] : null;

  const lastTwelveMonthsAdoptionTotal =
    analytics && latestAnalyticsMonthKey
      ? getLastTwelveMonthKeys(latestAnalyticsMonthKey).reduce(
          (total, monthKey) => total + (analytics.monthly[monthKey]?.adoptionCount ?? 0),
          0
        )
      : 0;

  const historicalAdoptionTotal = adoptionTotal + HISTORICAL_ADOPTIONS_ESTIMATE;

  const stats = [
    {
      value: `${historicalAdoptionTotal.toLocaleString('es-UY')}+`,
      label: 'Histórico',
    },
    {
      value: lastTwelveMonthsAdoptionTotal.toLocaleString('es-UY'),
      label: 'Últimos 12 meses',
    },
    {
      value: adoptableAnimalsTotal.length.toLocaleString('es-UY'),
      label: 'Buscando hogar',
    },
  ];

  const recentAdoptions = analytics ? getRecentAdoptions(analytics.monthly, 24) : [];

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-paper">
      <JsonLd data={ORGANIZATION_JSON_LD} />

      {/* Sticker hero */}
      <section className="relative overflow-hidden bg-paper px-4 pb-8 pt-10 sm:px-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="relative flex flex-col items-start gap-5">
            <div className="relative flex flex-col items-start gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-16 w-16 rotate-3 items-center justify-center overflow-hidden rounded-full border-2 border-ink/10 bg-paper-light p-1 shadow-sticker-sm">
                  <Image
                    src="/logo300.webp"
                    alt="Logo de Por los Animales Maldonado"
                    width={200}
                    height={200}
                    className="h-full w-full object-contain"
                  />
                </span>
                <StickerText
                  as="span"
                  text="PLAM"
                  tone="yellow"
                  className="-rotate-2 my-1 font-display text-7xl font-extrabold leading-[0.85] tracking-tight sm:text-8xl"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rotate-1 items-center gap-2 rounded-full bg-green-forest px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-paper-light shadow-sticker-sm">
                  <PetsIcon size={16} color="currentColor" title="Huella" />
                  Por los Animales Maldonado
                </span>
                <span className="rotate-3 rounded-full border-2 border-paper-light bg-signal px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sticker-sm">
                  Desde 2012
                </span>
              </div>
            </div>

            <p className="handwritten -rotate-1 max-w-lg text-3xl leading-tight text-ink/80 sm:text-4xl">
              Rescatamos. Cuidamos. <span className="brush-underline">Buscamos un hogar</span>.
            </p>

            <div className="flex flex-wrap gap-3">
              <SmartLink href="/adopta" variant="primary">
                Quiero adoptar
                <span aria-hidden="true">→</span>
              </SmartLink>
              <SmartLink href="/donaciones" variant="donate">
                Doná ahora
                <span aria-hidden="true">→</span>
              </SmartLink>
            </div>
          </div>

          <div className="grid gap-3">
            <SmartLink
              href="/adopta"
              className="flex -rotate-1 items-center gap-4 rounded-sticker border-4 border-paper-light bg-paper-light p-4 shadow-sticker transition-transform hover:-translate-y-0.5 hover:rotate-[-0.3deg] hover:shadow-sticker-lg"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sun text-ink">
                <PetsIcon size={26} color="currentColor" title="Adoptá" />
              </span>
              <span>
                <span className="block font-display text-xl font-extrabold leading-none text-ink">
                  Adoptá
                </span>
                <span className="mt-1 block text-xs font-bold uppercase tracking-wide text-ink/55">
                  Dale una segunda oportunidad
                </span>
              </span>
              <span className="ml-auto text-xl text-ink/40" aria-hidden="true">
                →
              </span>
            </SmartLink>

            <SmartLink
              href="/donaciones"
              className="flex rotate-1 items-center gap-4 rounded-sticker border-4 border-paper-light bg-paper-light p-4 shadow-sticker transition-transform hover:-translate-y-0.5 hover:rotate-[-0.3deg] hover:shadow-sticker-lg"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pink text-ink">
                <HeartIcon size={26} color="currentColor" title="Colaborá" />
              </span>
              <span>
                <span className="block font-display text-xl font-extrabold leading-none text-ink">
                  Colaborá
                </span>
                <span className="mt-1 block text-xs font-bold uppercase tracking-wide text-ink/55">
                  Tu ayuda hace la diferencia
                </span>
              </span>
              <span className="ml-auto text-xl text-ink/40" aria-hidden="true">
                →
              </span>
            </SmartLink>

            <SmartLink
              href="/involucrate"
              className="flex -rotate-1 items-center gap-4 rounded-sticker border-4 border-paper-light bg-paper-light p-4 shadow-sticker transition-transform hover:-translate-y-0.5 hover:rotate-[-0.3deg] hover:shadow-sticker-lg"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-forest text-paper-light">
                <StarIcon size={26} color="currentColor" title="Rescatá" />
              </span>
              <span>
                <span className="block font-display text-xl font-extrabold leading-none text-ink">
                  Rescatá
                </span>
                <span className="mt-1 block text-xs font-bold uppercase tracking-wide text-ink/55">
                  Sumate al rescate
                </span>
              </span>
              <span className="ml-auto text-xl text-ink/40" aria-hidden="true">
                →
              </span>
            </SmartLink>
          </div>
        </div>
      </section>

      <HeroCarrousel items={banners} replaceDefault />

      {/* Quick links strip */}
      <section className="border-y-2 border-ink/10 bg-paper-light">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 divide-x-2 divide-ink/10 sm:grid-cols-4">
          <SmartLink
            href="/adopta"
            className="flex flex-col items-center gap-1 px-4 py-5 text-center hover:bg-sun/40"
          >
            <PetsIcon size={28} color="currentColor" title="Animales en adopción" />
            <span className="font-display text-sm font-extrabold text-ink">
              Animales en adopción
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-ink/50">
              Encontrá a tu compañero
            </span>
          </SmartLink>
          <SmartLink
            href="/donaciones"
            className="flex flex-col items-center gap-1 px-4 py-5 text-center hover:bg-sun/40"
          >
            <HeartIcon size={28} color="currentColor" title="Ayudanos" />
            <span className="font-display text-sm font-extrabold text-ink">Ayudanos</span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-ink/50">
              Con donaciones o voluntariado
            </span>
          </SmartLink>
          <SmartLink
            href="https://www.instagram.com/porlosanimales_maldonado/?hl=es"
            className="flex flex-col items-center gap-1 px-4 py-5 text-center hover:bg-sun/40"
          >
            <InstagramIcon size={28} color="currentColor" title="Seguinos" />
            <span className="font-display text-sm font-extrabold text-ink">Seguinos</span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-ink/50">
              En redes
            </span>
          </SmartLink>
          <SmartLink
            href="/nosotros"
            className="flex flex-col items-center gap-1 px-4 py-5 text-center hover:bg-sun/40"
          >
            <UserIcon size={28} color="currentColor" title="Junto podemos más" />
            <span className="font-display text-sm font-extrabold text-ink">Junto podemos más</span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-ink/50">
              Conocé nuestra historia
            </span>
          </SmartLink>
        </div>
      </section>

      <Marquee
        items={['Rescatamos', 'Cuidamos', 'Buscamos un hogar', 'Adoptá', 'Colaborá']}
        tone="sun"
      />

      <main className="flex w-full flex-col">
        {/* Quiénes somos */}
        <section className="grain border-b-2 border-ink/10 bg-paper px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div className="relative">
              <div className="rotate-1 rounded-sticker-lg border-4 border-paper-light bg-paper-light p-2 shadow-sticker">
                <div className="aspect-square overflow-hidden rounded-sticker">
                  <Image
                    src="/madre-con-cachorros.webp"
                    alt="Madre con sus cachorros rescatados"
                    width={800}
                    height={800}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <Sticker tone="signal" rotate="2" className="absolute -bottom-4 right-4">
                Maldonado, Uruguay
              </Sticker>
            </div>

            <div className="flex flex-col gap-6">
              <SectionHeading
                eyebrow="Quiénes somos"
                title="Rescatamos. Cuidamos. Buscamos un hogar."
                description="Somos un grupo de rescatistas independientes que trabaja todos los días para que perros y gatos en situación de calle tengan una segunda oportunidad."
              />
              <div className="flex flex-wrap gap-3">
                <SmartLink href="/nosotros" variant="primary">
                  Conocenos
                  <span aria-hidden="true">→</span>
                </SmartLink>
                <SmartLink href="/involucrate" variant="secondary">
                  Sumate
                  <span aria-hidden="true">→</span>
                </SmartLink>
              </div>
            </div>
          </div>
        </section>

        {/* Animales en adopción */}
        <section className="paper-section border-b-2 border-ink/10 px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHeading
                eyebrow="Adopción"
                title="Nuestros rescatados"
                description="Conocé a quienes están esperando una familia. Cada adopción cambia dos vidas."
              />
              <SmartLink href="/adopta" variant="secondary">
                Ver todos
                <span aria-hidden="true">→</span>
              </SmartLink>
            </div>

            {adoptableAnimals.length > 0 ? (
              <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {adoptableAnimals.map((animal) => (
                  <Card key={animal.id} animal={animal} />
                ))}
              </div>
            ) : (
              <div className="mt-10 rounded-sticker-lg border-4 border-paper-light bg-paper p-8 shadow-sticker">
                <p className="font-display text-2xl font-extrabold leading-tight">
                  No hay animales publicados en este momento.
                </p>
                <p className="mt-2 text-sm font-semibold text-ink/70">
                  Escribinos para conocer los casos que están en tránsito o volvé a revisar pronto.
                </p>
                <SmartLink
                  href="mailto:porlosanimalesmaldo@gmail.com"
                  variant="primary"
                  className="mt-5 w-fit"
                >
                  Contactanos
                  <span aria-hidden="true">→</span>
                </SmartLink>
              </div>
            )}

            <div className="mt-10 flex -rotate-1 flex-col items-start gap-4 rounded-sticker-lg border-4 border-paper-light bg-sun p-6 shadow-sticker sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <p className="handwritten max-w-3xl text-3xl leading-tight text-ink sm:text-4xl">
                Porque ellos también merecen una{' '}
                <span className="brush-underline">segunda oportunidad</span>
              </p>
              <HeartIcon size={44} color="currentColor" title="Corazón" />
            </div>
          </div>
        </section>

        {/* Ayuda + números */}
        <section className="border-b-2 border-ink/10 bg-paper px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <ActionPanel
              eyebrow="Sumate"
              title="Ayudá a seguir haciendo la diferencia"
              text="Tu aporte nos permite rescatar, curar y encontrar hogares. También podés colaborar con traslados, tránsitos o difundiendo los casos."
              ctaLabel="Colaborá"
              ctaHref="/donaciones"
              tone="green"
            />

            <div className="rotate-1 rounded-sticker-lg border-4 border-paper-light bg-sun p-6 shadow-sticker sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <StickerText
                  as="p"
                  text="Nuestras acciones"
                  tone="green"
                  className="-rotate-1 my-1 font-display text-3xl font-extrabold leading-[1.1] tracking-tight"
                />
                <span className="rounded-full border-2 border-ink/10 bg-paper-light px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink shadow-sticker-sm">
                  Desde 2012
                </span>
              </div>
              <ul className="mt-6 divide-y-2 divide-ink/10 border-y-2 border-ink/10">
                {stats.map((stat) => (
                  <li key={stat.label} className="flex items-baseline justify-between gap-4 py-4">
                    <span className="font-display text-4xl font-extrabold leading-none">
                      {stat.value}
                    </span>
                    <span className="max-w-[9rem] text-right text-[11px] font-extrabold uppercase leading-tight tracking-wide text-ink/60">
                      {stat.label}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-wide text-ink/50">
                Histórico estimado: incluye adopciones anteriores a 2025.
              </p>
            </div>
          </div>
        </section>

        {recentAdoptions.length > 0 && (
          <section className="paper-section border-b-2 border-ink/10 py-16">
            <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionHeading
                  eyebrow="Finales felices"
                  title="Adopciones recientes"
                  description="Animales que encontraron su familia. Conocé sus historias."
                />
                <SmartLink href="/adopta/adoptados" variant="secondary">
                  Ver todos
                  <span aria-hidden="true">→</span>
                </SmartLink>
              </div>
            </div>

            <div className="mt-8 pl-4 sm:pl-6 lg:pl-[max(2rem,calc((100vw-72rem)/2+2rem))]">
              <AdoptionCarousel adoptions={recentAdoptions} viewAllHref="/adopta/adoptados" />
            </div>
          </section>
        )}

        <RevealSection
          imgSrc="/perro-amarillo-feliz.webp"
          imgAlt="Perro rescatado sonriendo"
          title="Hay muchas formas de ayudar"
          text="Podés ser hogar transitorio, ayudar con traslados, ofrecer un espacio para guardar donaciones, difundir casos o denunciar maltrato. Cada gesto suma al bienestar de quienes más nos necesitan."
          linkHref="/involucrate"
          linkText="Quiero ayudar"
        />

        <ImpactoBanner />

        {/* Sponsors */}
        {carousels.length > 0 && (
          <section className="border-b-2 border-ink bg-paper px-4 py-14 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-6xl">
              <SectionHeading
                eyebrow="Gracias"
                title="Nos acompañan"
                description="Empresas y personas que hacen posible nuestro trabajo."
              />
              <div className="mt-8 flex flex-col gap-6">
                {carousels.map((carousel) => {
                  const logos = carousel.sponsorIds
                    .map((id) => sponsorMap.get(id))
                    .filter((sponsor): sponsor is SponsorType => sponsor !== undefined)
                    .map((sponsor) => ({
                      src: sponsor.image.imgUrl,
                      alt: sponsor.image.imgAlt,
                      href: sponsor.href,
                    }));

                  return logos.length > 0 ? (
                    <LogoCarousel
                      key={carousel.id}
                      speed={carousel.speed}
                      reverse={carousel.direction === 'reverse'}
                      logos={logos}
                    />
                  ) : null;
                })}
              </div>
            </div>
          </section>
        )}

        {/* Redes */}
        <section className="paper-section border-b-2 border-ink/10 px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <SectionHeading
              eyebrow="Comunidad"
              title="Seguinos en nuestras redes"
              description="Publicamos rescates, adopciones y formas de ayudar. También podés escribirnos directamente."
            />

            <div className="mt-8 flex flex-wrap gap-3">
              <SmartLink
                href="https://www.facebook.com/PorLosAnimalesMaldonado"
                aria-label="Enlace a Facebook"
                variant="accent"
              >
                <FacebookIcon size={20} color="currentColor" title="Facebook" />
                Facebook
              </SmartLink>
              <SmartLink
                href="https://www.instagram.com/porlosanimales_maldonado/?hl=es"
                aria-label="Enlace a Instagram"
                variant="secondary"
              >
                <InstagramIcon size={20} color="currentColor" title="Instagram" />
                Instagram
              </SmartLink>
            </div>

            <div className="mt-10 border-t-2 border-ink/10 pt-6">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink/50">
                Nuestro correo electrónico
              </p>
              <a
                href="mailto:porlosanimalesmaldo@gmail.com"
                className="mt-2 inline-block break-all font-display text-2xl font-extrabold leading-none tracking-tight text-ink underline decoration-sun decoration-4 underline-offset-8 hover:text-green-forest sm:text-3xl"
              >
                porlosanimalesmaldo@gmail.com
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
