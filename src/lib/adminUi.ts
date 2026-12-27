/**
 * Shared Tailwind class recipes for admin module pages.
 * Keeps buttons, inputs and panels visually consistent with the PLAM sticker UI.
 */

export const ADMIN_INPUT_CLASS =
  'min-h-11 w-full rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold text-ink placeholder:text-ink/35 focus:border-green-forest focus:outline-none';

export const ADMIN_TEXTAREA_CLASS =
  'min-h-24 w-full rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold text-ink placeholder:text-ink/35 focus:border-green-forest focus:outline-none';

export const ADMIN_SELECT_CLASS =
  'min-h-11 w-full rounded-2xl border-2 border-ink/15 bg-paper-light px-3 py-2 text-sm font-semibold text-ink focus:border-green-forest focus:outline-none';

export const ADMIN_LABEL_CLASS =
  'mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-ink/60';

export const ADMIN_PRIMARY_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-paper-light bg-green-forest px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sticker disabled:cursor-wait disabled:opacity-50';

export const ADMIN_SECONDARY_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink bg-sun px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-ink shadow-sticker-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sticker disabled:cursor-wait disabled:opacity-50';

export const ADMIN_GHOST_BUTTON =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-full border-2 border-ink/15 bg-paper px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-ink transition-colors hover:bg-sun disabled:cursor-wait disabled:opacity-50';

export const ADMIN_DANGER_BUTTON =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-full border-2 border-paper-light bg-signal px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-paper-light shadow-sticker-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sticker disabled:cursor-wait disabled:opacity-50';

export const ADMIN_SMALL_BUTTON =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border-2 border-ink/15 bg-paper px-3 py-1.5 text-xs font-extrabold text-ink transition-colors hover:bg-sun disabled:cursor-wait disabled:opacity-50';

export const ADMIN_CHIP_CLASS =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition-colors';

export const ADMIN_PANEL_CLASS = 'admin-panel p-4 sm:p-5';

export const ADMIN_CARD_CLASS = 'admin-card p-4';

export const ADMIN_PILL_CLASS =
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold leading-tight';
