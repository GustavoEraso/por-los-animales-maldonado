import React from 'react';
import { ViewTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Animal } from '@/types';
import { CalendarIcon, HeartIcon, PetsIcon } from '@/components/Icons';
import StickerText from '@/components/ui/StickerText';
import { getStickerTilt } from '@/lib/stickerTilt';

/**
 * Animal card for the public adoption grid.
 *
 * Renders a framed photo with a sticker-style name, basic info and a link to
 * the animal detail page. Includes a playful hover lift and view transitions.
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
  responsible,
  onEventAction,
  eventActionDisabled = false,
}: {
  animal: Animal;
  href?: string;
  adminView?: boolean;
  responsible?: string;
  onEventAction?: () => void;
  eventActionDisabled?: boolean;
}): React.ReactElement {
  const { id, name, gender, lifeStage, images, status } = animal;
  const img = images?.[0] ?? {
    imgUrl: '/logo300.webp',
    imgAlt: 'Imagen no disponible',
  };

  const isDeceased = status.toLowerCase() === 'fallecido';
  const isAdopted = status === 'adoptado';
  const isFemale = gender.toLowerCase() === 'hembra';
  const stickerTilt = adminView ? '' : getStickerTilt(id || name || 'animal');
  const nameStickerTilt = adminView ? '' : getStickerTilt(`${id || name || 'animal'}-name`);

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker transition-all duration-200 hover:-translate-y-1.5 hover:rotate-[-0.4deg] hover:shadow-sticker-lg ${stickerTilt}`}
    >
      <Link href={href || `/adopta/${id}`} prefetch={false} className="flex flex-1 flex-col">
        <div className="relative">
          <div
            className={`aspect-square overflow-hidden bg-paper ${isDeceased ? 'grayscale' : ''}`}
          >
            <ViewTransition name={`animal-${id}`}>
              <Image
                src={img.imgUrl}
                alt={img.imgAlt}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                width={600}
                height={600}
              />
            </ViewTransition>
          </div>

          <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border-2 border-paper-light bg-sun text-ink shadow-sticker-sm">
            <HeartIcon size={18} color="currentColor" title="Corazón" />
          </span>

          {(animal.litterId || adminView) && (
            <div className="absolute left-2 top-2 z-10 flex flex-col items-start gap-1.5">
              {animal.litterId && (
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink/10 bg-sun px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink shadow-sticker-sm">
                  <PetsIcon size={12} color="currentColor" title="Huella" />
                  {animal.litterName ?? 'Camada'}
                </span>
              )}
              {adminView && isDeceased && (
                <span className="rounded-full border-2 border-paper-light bg-ink px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-paper-light">
                  Fallecido
                </span>
              )}
              {adminView && isAdopted && (
                <span className="rounded-full border-2 border-paper-light bg-green-forest px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-paper-light">
                  Adoptado
                </span>
              )}
              {adminView && !isDeceased && !isAdopted && !animal.isVisible && (
                <span className="rounded-full border-2 border-paper-light bg-signal px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-paper-light">
                  No se está mostrando
                </span>
              )}
              {adminView && !isDeceased && !isAdopted && !animal.isAvailable && (
                <span className="rounded-full border-2 border-paper-light bg-signal px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-paper-light">
                  No está disponible
                </span>
              )}
            </div>
          )}

          <span
            className={`absolute bottom-3 left-3 z-10 inline-flex max-w-[90%] items-center gap-2 transition-transform duration-200 group-hover:rotate-0 ${
              adminView
                ? 'rounded-full border-2 border-ink/30 bg-paper-light px-3.5 py-1.5 shadow-sticker-sm ring-4 ring-paper-light'
                : ''
            } ${nameStickerTilt}`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink/10 bg-paper-light text-ink shadow-sticker-sm">
              <PetsIcon size={20} color="currentColor" title="Huella" />
            </span>
            {adminView ? (
              <span className="truncate font-display text-lg font-extrabold leading-none text-ink">
                {name}
              </span>
            ) : (
              <StickerText
                as="span"
                text={name}
                tone={isFemale ? 'pink' : 'yellow'}
                size="sm"
                className="whitespace-nowrap font-display text-4xl font-extrabold leading-none"
              />
            )}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-2 bg-paper-light p-4">
          {adminView && (
            <span className="w-fit rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink/60">
              ID: {animal.id}
            </span>
          )}

          {adminView && responsible && (
            <p className="text-xs font-semibold text-ink/70">
              <span className="font-extrabold uppercase tracking-wide text-ink/45">
                Responsable:
              </span>{' '}
              {responsible}
            </p>
          )}

          {status !== 'fallecido' && (
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink/55">
              {gender} · {lifeStage}
            </p>
          )}

          <span className="mt-auto inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-green-forest transition-colors group-hover:text-ink">
            Conocelo <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
      {adminView && onEventAction && (
        <button
          type="button"
          onClick={onEventAction}
          disabled={eventActionDisabled}
          className="relative z-20 flex items-center justify-center gap-1.5 border-t-2 border-ink/10 bg-paper px-3 py-2.5 text-xs font-extrabold uppercase tracking-wide text-ink transition-colors hover:bg-sun disabled:cursor-wait disabled:opacity-60"
          title="Registrar evento o gasto"
        >
          <CalendarIcon size={16} />
          {eventActionDisabled ? 'Cargando…' : 'Registrar evento'}
        </button>
      )}
    </article>
  );
}
