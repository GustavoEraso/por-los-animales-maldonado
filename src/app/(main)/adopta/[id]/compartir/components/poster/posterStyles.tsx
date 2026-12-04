import type { ReactNode } from 'react';

/** Color scheme values available to the poster. */
export interface PosterColorScheme {
  primary: string;
  secondary: string;
  accent: string;
  primaryText: string;
  secondaryText: string;
}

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
  icon: (size: number) => ReactNode;
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
}

const INK = '#241f19';
const PAPER_LIGHT = '#fffdf7';

/**
 * Parses a hex color into its RGB channels.
 *
 * @param hex - Hex color such as `#241f19`
 * @returns RGB channels normalized to 0–1
 */
function parseHexColor(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((channel) => `${channel}${channel}`)
          .join('')
      : normalized;

  return [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(value.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
}

/**
 * Returns the relative luminance of a color.
 *
 * @param hex - Hex color
 * @returns Relative luminance from 0 to 1
 */
function getLuminance(hex: string): number {
  const [red, green, blue] = parseHexColor(hex);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * Returns the contrast ratio between two colors.
 *
 * @param first - First color
 * @param second - Second color
 * @returns Contrast ratio
 */
function getContrastRatio(first: string, second: string): number {
  const firstLuminance = getLuminance(first);
  const secondLuminance = getLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks a readable text color for a poster pill.
 *
 * It respects the scheme's preferred text color when it meets a 4.5:1 contrast
 * ratio, otherwise falls back to ink or paper-light.
 *
 * @param backgroundColor - Pill background
 * @param preferredTextColor - Scheme text color
 * @returns A readable text color
 */
export function getReadablePosterText(
  backgroundColor: string,
  preferredTextColor?: string
): string {
  if (preferredTextColor && getContrastRatio(backgroundColor, preferredTextColor) >= 4.5) {
    return preferredTextColor;
  }

  return getContrastRatio(backgroundColor, INK) >= getContrastRatio(backgroundColor, PAPER_LIGHT)
    ? INK
    : PAPER_LIGHT;
}

/**
 * Picks a visible border for a poster pill.
 *
 * @param backgroundColor - Pill background
 * @returns Ink for light pills, paper-light for dark pills
 */
export function getPosterPillBorder(backgroundColor: string): string {
  return getLuminance(backgroundColor) > 0.45 ? 'rgb(36 31 25 / 0.16)' : PAPER_LIGHT;
}
