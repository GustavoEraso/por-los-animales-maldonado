'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { HeartIcon, PetsIcon } from '@/components/Icons';
import StickerText from '@/components/ui/StickerText';
import {
  getAdoptionAttributes,
  getAdoptionDateLabel,
  type AdoptionEntry,
} from '@/lib/adoptions/entries';
import { getStickerTilt } from '@/lib/stickerTilt';

interface AdoptionCardProps {
  /** Adoption entry from the monthly analytics summary. */
  adoption: AdoptionEntry;
  /** Loads the image eagerly when it is above the fold. */
  priority?: boolean;
}

/**
 * Card used by the recent-adoptions carousel and the adopted-animals grid.
 *
 * @param props - Adoption data and image priority
 * @returns The rendered adoption card
 *
 * @example
 * <AdoptionCard adoption={entry} />
 */
export default function AdoptionCard({
  adoption,
  priority = false,
}: AdoptionCardProps): React.ReactElement {
  const name = adoption.name.trim() || 'Sin nombre';
  const image = adoption.img ?? {
    imgUrl: '/logo300.webp',
    imgAlt: 'Imagen no disponible',
  };
  const tone = adoption.gender === 'hembra' ? 'pink' : 'yellow';
  const attributes = getAdoptionAttributes(adoption);
  const stickerTilt = getStickerTilt(`${adoption.animalId}-adopted`);
  const nameStickerTilt = getStickerTilt(`${adoption.animalId}-adopted-name`);
  const cardClassName = `group flex h-full flex-col overflow-hidden rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker transition-all duration-200 hover:-translate-y-1 hover:rotate-[-0.3deg] hover:shadow-sticker-lg ${stickerTilt}`;

  const cardContent = (
    <>
      <div className="relative">
        <div className="aspect-square overflow-hidden bg-paper">
          <Image
            src={image.imgUrl}
            alt={image.imgAlt}
            width={600}
            height={600}
            priority={priority}
            sizes="(max-width: 640px) 82vw, 320px"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>

        <span className="absolute left-3 top-3 rounded-full border-2 border-paper-light bg-green-forest px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-paper-light shadow-sticker-sm">
          Adoptado
        </span>

        <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border-2 border-paper-light bg-sun text-ink shadow-sticker-sm">
          <HeartIcon size={18} color="currentColor" title="Adoptado" />
        </span>

        <span
          className={`absolute bottom-3 left-3 z-10 inline-flex max-w-[88%] items-center gap-1.5 transition-transform duration-200 group-hover:rotate-0 ${nameStickerTilt}`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink/10 bg-paper-light text-ink shadow-sticker-sm">
            <PetsIcon size={16} color="currentColor" title="Huella" />
          </span>
          <StickerText
            as="span"
            text={name}
            tone={tone}
            size="sm"
            className="whitespace-nowrap font-display text-2xl font-extrabold leading-none"
          />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 bg-paper-light p-4">
        {attributes && (
          <p className="text-xs font-extrabold uppercase leading-snug tracking-wide text-ink/55">
            {attributes}
          </p>
        )}

        <p className="text-xs font-bold leading-snug text-ink/60">
          {getAdoptionDateLabel(adoption)}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          {adoption.isExternal ? (
            <span className="rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink/50">
              Caso externo
            </span>
          ) : (
            <span className="text-xs font-extrabold uppercase tracking-wide text-green-forest transition-colors group-hover:text-ink">
              Ver perfil <span aria-hidden="true">→</span>
            </span>
          )}
        </div>
      </div>
    </>
  );

  if (adoption.isExternal) {
    return <article className={cardClassName}>{cardContent}</article>;
  }

  return (
    <Link
      href={`/adopta/${adoption.animalId}`}
      prefetch={false}
      className={cardClassName}
      aria-label={`Ver el perfil de ${name}`}
    >
      {cardContent}
    </Link>
  );
}
