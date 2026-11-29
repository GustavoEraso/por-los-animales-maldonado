import type { ReactNode } from 'react';

/** Visual tones available for poster information pills. */
export type PosterPillTone = 'paper' | 'sun' | 'signal' | 'green';

/** Class recipes for each poster pill tone. */
export const POSTER_PILL_TONES: Record<PosterPillTone, { container: string; icon: string }> = {
  paper: {
    container: 'border-paper-light bg-paper-light/95 text-ink',
    icon: 'text-ink',
  },
  sun: {
    container: 'border-paper-light bg-sun text-ink',
    icon: 'text-ink',
  },
  signal: {
    container: 'border-paper-light bg-signal text-paper-light',
    icon: 'text-paper-light',
  },
  green: {
    container: 'border-paper-light bg-green-dark text-paper-light',
    icon: 'text-paper-light',
  },
};

const OUTLINE_DIRECTIONS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const;

/**
 * Builds a layered text shadow that mimics a sticker outline.
 *
 * html2canvas-pro captures text-shadow more reliably than -webkit-text-stroke,
 * so the poster uses this stack instead of the public StickerText component.
 *
 * @param outline - Inner outline color
 * @param outer - Outer outline color
 * @returns A CSS text-shadow value
 */
export function getPosterNameShadow(outline: string, outer: string): string {
  const inner = OUTLINE_DIRECTIONS.map(([x, y]) => `${x * 3}px ${y * 3}px 0 ${outline}`);
  const external = OUTLINE_DIRECTIONS.map(([x, y]) => `${x * 6}px ${y * 6}px 0 ${outer}`);

  return [...inner, ...external, `0 8px 0 ${outline}`, '0 12px 16px rgb(0 0 0 / 0.35)'].join(', ');
}

/**
 * Builds a lighter outline for the litter headline.
 *
 * @param outline - Outline color
 * @returns A CSS text-shadow value
 */
export function getPosterHeadlineShadow(outline: string): string {
  const outlineLayers = OUTLINE_DIRECTIONS.map(([x, y]) => `${x * 2}px ${y * 2}px 0 ${outline}`);

  return [...outlineLayers, `0 4px 0 ${outline}`].join(', ');
}

/**
 * Reduces the name size for long animal names so the hero text still fits.
 *
 * @param name - Animal name
 * @param baseSize - User-selected size
 * @returns A fitted font size in pixels
 */
export function getFittedNameSize(name: string, baseSize: number): number {
  const length = name.trim().length;

  if (length <= 8) return baseSize;

  return Math.max(28, Math.round(baseSize * (8 / length)));
}

/** A single pill rendered on the poster. */
export interface PosterPillSpec {
  id: string;
  label: string;
  tone: PosterPillTone;
  icon: ReactNode;
}
