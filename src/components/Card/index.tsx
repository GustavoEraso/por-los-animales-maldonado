import React from 'react';
import { ViewTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Animal } from '@/types';

/**
 * Animal card for the public adoption grid.
 *
 * Renders a framed photo with a sticker-style name, basic info and a link to
 * the animal detail page. Includes hover lift and view transitions.
 *
 * @param props.animal - Animal data
 * @param props.href - Optional custom link target
 * @param props.adminView - Shows internal status badges and the animal id
 * @returns The rendered animal card
 *
 * @example
 * <Card animal={animalData} />
 */
export default function Card({
  animal,
  href,
  adminView,
}: {
  animal: Animal;
  href?: string;
  adminView?: boolean;
}): React.ReactElement {
  const { id, name, gender, lifeStage, images, status } = animal;
  const img = images?.[0] ?? {
    imgUrl: '/logo300.webp',
    imgAlt: 'Imagen no disponible',
  };

  const isDeceased = status.toLowerCase() === 'fallecido';
  const isAdopted = status === 'adoptado';

  return (
    <article className="group relative flex h-full flex-col border-2 border-ink bg-paper-light shadow-brutal transition-all duration-150 hover:-translate-x-1 hover:-translate-y-1 hover:shadow-brutal-lg">
      <Link
        href={href || `/adopta/${id}`}
        prefetch={false}
        className="flex h-full flex-col"
      >
        <div className="relative border-b-2 border-ink">
          <div className={`aspect-square overflow-hidden bg-paper ${isDeceased ? 'grayscale' : ''}`}>
            <ViewTransition name={`animal-${id}`}>
              <Image
                src={img.imgUrl}
                alt={img.imgAlt}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                width={600}
                height={600}
              />
            </ViewTransition>
          </div>

          {(animal.litterId || adminView) && (
            <div className="absolute left-2 top-2 z-10 flex flex-col items-start gap-1.5">
              {animal.litterId && (
                <span className="border-2 border-ink bg-sun px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink shadow-brutal-sm">
                  🐾 {animal.litterName ?? 'Camada'}
                </span>
              )}
              {adminView && isDeceased && (
                <span className="border-2 border-ink bg-ink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-paper shadow-brutal-sm">
                  Fallecido
                </span>
              )}
              {adminView && isAdopted && (
                <span className="border-2 border-ink bg-green-forest px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-paper shadow-brutal-sm">
                  Adoptado
                </span>
              )}
              {adminView && !isDeceased && !isAdopted && !animal.isVisible && (
                <span className="border-2 border-ink bg-signal px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-brutal-sm">
                  No se está mostrando
                </span>
              )}
              {adminView && !isDeceased && !isAdopted && !animal.isAvailable && (
                <span className="border-2 border-ink bg-signal px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-brutal-sm">
                  No está disponible
                </span>
              )}
            </div>
          )}

          <span className="absolute -bottom-4 left-3 z-10 inline-block max-w-[85%] -rotate-1 truncate border-2 border-ink bg-paper-light px-3 py-1 font-display text-lg uppercase leading-none tracking-tight text-ink shadow-brutal-sm">
            {name}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4 pt-7">
          {adminView && (
            <span className="w-fit border border-ink/30 bg-paper px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink/60">
              ID: {animal.id}
            </span>
          )}

          {status !== 'fallecido' && (
            <p className="text-xs font-bold uppercase tracking-wide text-ink/60">
              {gender} · {lifeStage}
            </p>
          )}

          <span className="mt-auto inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-green-forest transition-colors group-hover:text-ink">
            Conocelo <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
    </article>
  );
}
