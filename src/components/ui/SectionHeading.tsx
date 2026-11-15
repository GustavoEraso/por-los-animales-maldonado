import React from 'react';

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
 * Section title block for the neo-brutalist public pages.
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
          className={`inline-flex items-center border-2 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${
            isDark
              ? 'border-paper bg-sun text-ink shadow-brutal-paper-sm'
              : 'border-ink bg-sun text-ink shadow-brutal-sm'
          }`}
        >
          {eyebrow}
        </span>
      )}
      <h2
        id={id}
        className={`font-display text-4xl uppercase leading-[0.9] tracking-tight sm:text-5xl lg:text-6xl ${
          isDark ? 'text-paper' : 'text-ink'
        }`}
      >
        {title}
      </h2>
      {description && (
        <p
          className={`max-w-2xl text-base font-medium leading-relaxed sm:text-lg ${
            isDark ? 'text-paper/80' : 'text-ink/70'
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
