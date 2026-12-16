'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, PetsIcon } from '@/components/Icons';
import AdoptionCard from '@/components/AdoptionCard';
import { getButtonClass } from '@/lib/uiStyles';
import type { AdoptionEntry } from '@/lib/adoptions/entries';

interface AdoptionCarouselProps {
  /** Recent adoption entries, already sorted by the server. */
  adoptions: AdoptionEntry[];
  /** Optional destination for the final "view all" card. */
  viewAllHref?: string;
}

function subscribeToReducedMotion(onChange: () => void): () => void {
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  mediaQuery.addEventListener('change', onChange);

  return () => mediaQuery.removeEventListener('change', onChange);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

/**
 * Horizontal carousel of recent adoptions.
 *
 * Auto-advances every few seconds, pauses on hover/focus and stops permanently
 * after manual interaction. Respects the reduced-motion preference.
 *
 * @param props - Recent adoption entries
 * @returns The adoption carousel
 *
 * @example
 * <AdoptionCarousel adoptions={recentAdoptions} />
 */
export default function AdoptionCarousel({
  adoptions,
  viewAllHref,
}: AdoptionCarouselProps): React.ReactElement | null {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [userInteracted, setUserInteracted] = useState<boolean>(false);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const scrollByCard = useCallback(
    (direction: 'prev' | 'next'): void => {
      const track = trackRef.current;
      if (!track) return;

      const firstCard = track.querySelector<HTMLElement>('[data-adoption-card]');
      const cardWidth = (firstCard?.offsetWidth ?? Math.round(track.clientWidth * 0.85)) + 16;
      const maxScrollLeft = track.scrollWidth - track.clientWidth;
      const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

      if (direction === 'next' && track.scrollLeft >= maxScrollLeft - 8) {
        track.scrollTo({ left: 0, behavior });
        return;
      }

      if (direction === 'prev' && track.scrollLeft <= 8) {
        track.scrollTo({ left: maxScrollLeft, behavior });
        return;
      }

      track.scrollBy({
        left: direction === 'next' ? cardWidth : -cardWidth,
        behavior,
      });
    },
    [prefersReducedMotion]
  );

  useEffect(() => {
    if (prefersReducedMotion || isPaused || userInteracted || adoptions.length < 2) return;

    const intervalId = window.setInterval(() => scrollByCard('next'), 5000);

    return () => window.clearInterval(intervalId);
  }, [adoptions.length, isPaused, prefersReducedMotion, scrollByCard, userInteracted]);

  const handleManualScroll = (direction: 'prev' | 'next'): void => {
    setUserInteracted(true);
    scrollByCard(direction);
  };

  const handleBlur = (event: React.FocusEvent<HTMLDivElement>): void => {
    const nextTarget = event.relatedTarget;

    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setIsPaused(false);
    }
  };

  if (adoptions.length === 0) return null;

  return (
    <div className="relative">
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 scrollbar-hide"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={handleBlur}
        onTouchStart={() => setUserInteracted(true)}
        aria-roledescription="carrusel"
        aria-label="Adopciones recientes"
      >
        {adoptions.map((adoption, index) => (
          <div
            key={`${adoption.monthKey}-${adoption.animalId}-${index}`}
            data-adoption-card
            className="w-[82vw] max-w-[320px] shrink-0 snap-start sm:w-[320px]"
          >
            <AdoptionCard adoption={adoption} priority={index < 4} />
          </div>
        ))}

        {viewAllHref && (
          <div
            data-adoption-card
            className="w-[82vw] max-w-[320px] shrink-0 snap-start sm:w-[320px]"
          >
            <Link
              href={viewAllHref}
              className="group flex h-full min-h-[420px] -rotate-1 flex-col items-center justify-center gap-4 rounded-sticker border-4 border-paper-light bg-sun p-6 text-center shadow-sticker transition-all duration-200 hover:-translate-y-1 hover:rotate-0 hover:shadow-sticker-lg"
              aria-label="Ver todos los adoptados"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink/10 bg-paper-light text-ink shadow-sticker-sm">
                <PetsIcon size={32} color="currentColor" title="Huella" />
              </span>
              <span className="rounded-full border-2 border-ink/10 bg-paper-light px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink shadow-sticker-sm">
                Finales felices
              </span>
              <span className="font-display text-3xl font-extrabold leading-none text-ink">
                Ver todos los adoptados
              </span>
              <span className="text-sm font-semibold leading-relaxed text-ink/65">
                Conocé todas las historias que ya encontraron un hogar.
              </span>
              <span className={getButtonClass('primary', 'mt-2 px-4 py-2.5 text-sm')}>
                Ver historias
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 pl-4 pr-4 sm:pl-6 sm:pr-6 lg:pl-8 lg:pr-8">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink/45">
          Deslizá para ver más historias
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleManualScroll('prev')}
            aria-label="Adopciones anteriores"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink/10 bg-paper-light text-ink shadow-sticker-sm transition-all hover:-translate-y-0.5 hover:bg-sun hover:shadow-sticker"
          >
            <ChevronLeftIcon size={16} title="Anterior" />
          </button>
          <button
            type="button"
            onClick={() => handleManualScroll('next')}
            aria-label="Siguientes adopciones"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink/10 bg-paper-light text-ink shadow-sticker-sm transition-all hover:-translate-y-0.5 hover:bg-sun hover:shadow-sticker"
          >
            <ChevronRightIcon size={16} title="Siguiente" />
          </button>
        </div>
      </div>
    </div>
  );
}
