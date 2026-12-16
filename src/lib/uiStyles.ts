/**
 * Shared class recipes for the cute cartoon-sticker UI.
 *
 * Keeping the strings in one module avoids drifting styles between links,
 * buttons, cards and form controls across the public site.
 */

export const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 px-6 py-3 font-display text-base font-extrabold leading-none transition-all duration-200 disabled:pointer-events-none disabled:opacity-50';

const BUTTON_PRESS =
  'hover:-translate-y-0.5 hover:shadow-sticker-lg active:translate-y-0.5 active:shadow-sticker-sm';

export const BUTTON_VARIANTS = {
  primary: `${BUTTON_BASE} border-paper-light bg-green-forest text-paper-light shadow-sticker ${BUTTON_PRESS}`,
  secondary: `${BUTTON_BASE} border-ink bg-paper-light text-ink shadow-sticker ${BUTTON_PRESS}`,
  donate: `${BUTTON_BASE} border-paper-light bg-signal text-paper-light shadow-sticker ${BUTTON_PRESS}`,
  accent: `${BUTTON_BASE} border-ink bg-sun text-ink shadow-sticker ${BUTTON_PRESS}`,
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

/**
 * Returns the class list for a button or a link styled as a button.
 *
 * @param variant - Visual variant
 * @param className - Optional extra classes
 * @returns The combined class list
 */
export function getButtonClass(variant: ButtonVariant = 'primary', className = ''): string {
  return `${BUTTON_VARIANTS[variant]} ${className}`.trim();
}

export const CARD_BASE =
  'rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker';
export const CARD_INTERACTIVE =
  'sticker-card-interactive transition-transform duration-200 hover:-translate-y-1';

export const BADGE_BASE =
  'inline-flex items-center gap-1 rounded-full border-2 border-ink bg-paper-light px-2.5 py-0.5 text-[11px] font-extrabold uppercase leading-tight tracking-wide';

export const INPUT_BASE = 'sticker-input';
export const LABEL_BASE = 'text-xs font-extrabold uppercase tracking-wide text-ink';

export const SECTION_PADDING = 'px-4 py-16 sm:px-6 lg:px-8';
export const SECTION_CONTAINER = 'mx-auto w-full max-w-6xl';

export const STICKER_LABEL = 'sticker-label text-xs font-extrabold uppercase tracking-wide';
export const HANDWRITTEN = 'handwritten';
