import Hero from '@/components/Hero';
import CardContainer from '@/containers/CardContainer';
import SearchBox from '@/components/SearchBox';
import Pagination from '@/components/Pagination';
import { buildFiltersFromSearchParams } from '@/lib/searchParamsUtils';
import { getAnimalsData } from '@/lib/data/animals';
import { filterAndPaginateAnimals } from '@/lib/filterAndPaginateAnimals';
import { SponsorType } from '@/types';
import { Metadata } from 'next';
import LogoCarousel from '@/components/LogoCarousel';
import { getSponsorsData, getCarouselsForPlace } from '@/lib/data/sponsors';
import { Suspense } from 'react';
import AdoptaSkeleton from './Skeleton';
import JsonLd from '@/components/JsonLd';
import { SITE_URL, SITE_NAME } from '@/lib/site';

const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: '¿Cómo puedo adoptar un animal?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Buscá en la lista de animales en adopción, conocé su historia y postulate con el formulario de adopción de la mascota que elegiste.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Qué requisitos hay para adoptar?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Adoptar una mascota es un compromiso para toda la vida que requiere tiempo, dedicación, amor y recursos. Llená el formulario y nuestro equipo se pondrá en contacto.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Qué pasa si el animal no está disponible?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Si una mascota no está disponible por el momento, no se puede postular su adopción hasta que vuelva a estarlo.',
      },
    },
  ],
};

export const generateMetadata = (): Metadata => {
  return {
    title: 'Animales en adopción',
    description: `Perros y gatos en adopción en ${SITE_NAME}, Maldonado, Uruguay. Animales rescatados que buscan un hogar lleno de amor.`,
    alternates: {
      canonical: `${SITE_URL}/adopta`,
    },
    openGraph: {
      title: 'Adopta una mascota 🐾',
      description:
        'Conoce a nuestros animales en adopción. Perros, gatos y otros animales esperan encontrar un hogar lleno de amor.',
      url: `${SITE_URL}/adopta`,
      images: [
        {
          url: `${SITE_URL}/og/cachorritos.jpg`,
          width: 1200,
          height: 630,
          alt: 'Animales en adopción',
        },
      ],
      type: 'website',
    },
  };
};

interface AdoptaProps {
  searchParams: Promise<{
    nombre?: string;
    especies?: string;
    tamanos?: string;
    generos?: string;
    etapasVida?: string;
    ordenarPor?: string;
    orden?: string;
    pagina?: string;
    limite?: string;
  }>;
}

export default function AdoptaPage({ searchParams }: AdoptaProps) {
  return (
    <Suspense fallback={<AdoptaSkeleton />}>
      <AdoptaContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdoptaContent({ searchParams }: AdoptaProps) {
  const params = await searchParams;
  const filters = buildFiltersFromSearchParams(params);
  const [animalsData, sponsors, carousels] = await Promise.all([
    getAnimalsData(),
    getSponsorsData(),
    getCarouselsForPlace('adopta'),
  ]);

  const result = filterAndPaginateAnimals(animalsData, filters);
  const animals = result.data;
  const pagination = result.pagination;

  // Use first animal for cover image (deterministic, no Math.random during render)
  const sponsorMap = new Map<string, SponsorType>(sponsors.map((s) => [s.id, s]));
  const currentRandomAnimal = animals[0];
  const cover = currentRandomAnimal?.images?.length
    ? currentRandomAnimal.images?.[0]?.imgUrl
    : undefined;

  return (
    <div className="flex min-h-screen w-full flex-col items-center gap-8 bg-paper">
      <JsonLd data={FAQ_JSON_LD} />
      <Hero imgURL={cover} title="Animales en adopción" />
      <section className="flex w-full max-w-7xl flex-col items-center justify-center gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <SearchBox />
        <div className="w-full">
          <p className="mb-4 text-xs font-bold uppercase tracking-wide text-ink/60">
            {pagination
              ? `Mostrando ${animals.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}-${Math.min(pagination.page * pagination.limit, pagination.total)} de ${pagination.total} animales`
              : `${animals.length} ${animals.length === 1 ? 'animal encontrado' : 'animales encontrados'}`}
          </p>
          <CardContainer animalsList={animals} />

          {pagination && (
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
            />
          )}
        </div>
      </section>
      {/* Sponsors carousel */}
      {carousels.length > 0 && (
        <section className="flex w-full flex-col items-center justify-center border-t-2 border-ink py-12">
          {carousels.map((carousel) => {
            const logos = carousel.sponsorIds
              .map((id) => sponsorMap.get(id))
              .filter((s): s is SponsorType => s !== undefined)
              .map((s) => ({ src: s.image.imgUrl, alt: s.image.imgAlt, href: s.href }));
            return logos.length > 0 ? (
              <LogoCarousel
                key={carousel.id}
                speed={carousel.speed}
                reverse={carousel.direction === 'reverse'}
                logos={logos}
              />
            ) : null;
          })}
        </section>
      )}
    </div>
  );
}
