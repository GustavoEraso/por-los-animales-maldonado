/**
 * Shared class recipes for the neo-brutalist UI.
 *
 * Keeping the strings in one module avoids drifting styles between links,
 * buttons, cards and form controls across the public site.
 */

export const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 border-2 border-ink px-6 py-3 font-display text-sm uppercase leading-none tracking-wide transition-all duration-150 disabled:pointer-events-none disabled:opacity-50';

const BUTTON_PRESS =
  'hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-brutal-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none';

export const BUTTON_VARIANTS = {
  primary: `${BUTTON_BASE} bg-green-forest text-paper shadow-brutal ${BUTTON_PRESS}`,
  secondary: `${BUTTON_BASE} bg-paper-light text-ink shadow-brutal ${BUTTON_PRESS}`,
  donate: `${BUTTON_BASE} bg-signal text-white shadow-brutal ${BUTTON_PRESS}`,
  accent: `${BUTTON_BASE} bg-sun text-ink shadow-brutal ${BUTTON_PRESS}`,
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

export const CARD_BASE = 'border-2 border-ink bg-paper-light shadow-brutal';
export const CARD_INTERACTIVE =
  'brutal-card-interactive transition-transform duration-150 hover:border-ink';

export const BADGE_BASE =
  'inline-flex items-center gap-1 border-2 border-ink px-2 py-0.5 text-[11px] font-bold uppercase leading-tight tracking-wide';

export const INPUT_BASE = 'brutal-input';
export const LABEL_BASE = 'text-xs font-bold uppercase tracking-wide text-ink';

export const SECTION_PADDING = 'px-4 py-16 sm:px-6 lg:px-8';
export const SECTION_CONTAINER = 'mx-auto w-full max-w-6xl';
