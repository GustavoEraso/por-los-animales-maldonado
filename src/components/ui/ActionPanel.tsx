import React from 'react';
import SmartLink from '@/lib/SmartLink';
import { BUTTON_VARIANTS, type ButtonVariant } from '@/lib/uiStyles';

interface ActionPanelProps {
  /** Optional sticker label above the title. */
  eyebrow?: string;
  /** Large panel title. */
  title: string;
  /** Supporting copy. */
  text: string;
  /** Call to action label. */
  ctaLabel: string;
  /** Call to action destination. */
  ctaHref: string;
  /** Color treatment for the panel. */
  tone?: 'ink' | 'sun' | 'green' | 'signal' | 'paper';
  /** Extra classes for layout overrides. */
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<ActionPanelProps['tone']>, string> = {
  ink: 'bg-ink text-paper-light',
  sun: 'bg-sun text-ink',
  green: 'bg-green-forest text-paper-light',
  signal: 'bg-signal text-paper-light',
  paper: 'bg-paper-light text-ink',
};

const CTA_VARIANTS: Record<NonNullable<ActionPanelProps['tone']>, ButtonVariant> = {
  ink: 'accent',
  sun: 'primary',
  green: 'accent',
  signal: 'secondary',
  paper: 'primary',
};

/**
 * Large call-to-action panel used to break up the page rhythm.
 *
 * @param props - Panel copy, tone and CTA
 * @returns The action panel
 *
 * @example
 * <ActionPanel
 *   eyebrow="Sumate"
 *   title="Ayudá a seguir haciendo la diferencia"
 *   text="Tu aporte nos permite rescatar, curar y encontrar hogares."
 *   ctaLabel="Colaborá"
 *   ctaHref="/donaciones"
 *   tone="ink"
 * />
 */
export default function ActionPanel({
  eyebrow,
  title,
  text,
  ctaLabel,
  ctaHref,
  tone = 'ink',
  className = '',
}: ActionPanelProps): React.ReactElement {
  return (
    <section
      className={`grain relative flex h-full flex-col justify-between gap-8 rounded-sticker-lg border-4 border-paper-light p-6 shadow-sticker sm:p-8 ${TONE_CLASSES[tone]} ${className}`}
    >
      <div className="relative z-10 flex flex-col gap-4">
        {eyebrow && (
          <span className="inline-flex w-fit items-center rounded-full border-2 border-paper-light bg-sun px-4 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink shadow-sticker-sm">
            {eyebrow}
          </span>
        )}
        <h3 className="font-display text-3xl font-extrabold leading-[0.95] tracking-tight sm:text-4xl">
          {title}
        </h3>
        <p className="max-w-prose text-sm font-semibold leading-relaxed sm:text-base">{text}</p>
      </div>

      <SmartLink
        href={ctaHref}
        className={`${BUTTON_VARIANTS[CTA_VARIANTS[tone]]} relative z-10 self-start`}
      >
        {ctaLabel}
        <span aria-hidden="true">→</span>
      </SmartLink>
    </section>
  );
}
