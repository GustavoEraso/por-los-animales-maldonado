import React from 'react';
import StickerText from './StickerText';

interface SectionHeadingProps {
  /** Short label rendered inside a sticker above the title. */
  eyebrow?: string;
  /** Main section title. */
  title: string;
  /** Optional supporting paragraph. */
  description?: string;
  /** Color treatment for dark sections. */
  tone?: 'light' | 'dark';
  /** Horizontal alignment of the block. */
  align?: 'left' | 'center';
  /** Optional anchor id for in-page navigation. */
  id?: string;
  /** Extra classes for layout overrides. */
  className?: string;
}

/**
 * Section title block for the cartoon-sticker public pages.
 *
 * @param props - Heading content and visual options
 * @returns The heading block
 *
 * @example
 * <SectionHeading eyebrow="Adopción" title="Animales en adopción" />
 */
export default function SectionHeading({
  eyebrow,
  title,
  description,
  tone = 'light',
  align = 'left',
  id,
  className = '',
}: SectionHeadingProps): React.ReactElement {
  const isDark = tone === 'dark';

  return (
    <div
      className={`flex flex-col gap-4 ${
        align === 'center' ? 'items-center text-center' : 'items-start text-left'
      } ${className}`}
    >
      {eyebrow && (
        <span
          className={`inline-flex items-center rounded-full border-2 px-4 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] shadow-sticker-sm ${
            isDark ? 'border-paper-light bg-sun text-ink' : 'border-ink bg-sun text-ink'
          }`}
        >
          {eyebrow}
        </span>
      )}
      <StickerText
        as="h2"
        id={id}
        text={title}
        tone="yellow"
        className="-rotate-1 mt-1 mb-2 font-display text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl"
      />
      {description && (
        <p
          className={`max-w-2xl text-base font-semibold leading-relaxed sm:text-lg ${
            isDark ? 'text-paper-light/80' : 'text-ink/70'
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
