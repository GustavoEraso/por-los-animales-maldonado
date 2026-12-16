/** Shared surface for the share poster control panels. */
export const CONTROL_PANEL_CLASS =
  'flex flex-col gap-6 rounded-sticker border-2 border-ink/10 bg-paper-light p-6 shadow-sticker-sm';

/** Base classes for a selectable option card. */
export const OPTION_BASE =
  'w-full rounded-2xl border-2 p-3 text-left font-medium text-ink transition-all duration-200';

/** Selected option: forest green, never signal red. */
export const OPTION_SELECTED = 'border-green-forest bg-green-forest/10';

/** Idle option with a soft green hover. */
export const OPTION_IDLE = 'border-ink/10 hover:border-green-forest/40';
