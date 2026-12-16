import React from 'react';
import { PetsIcon } from '@/components/Icons';

interface MarqueeProps {
  /** Phrases repeated across the strip. */
  items: string[];
  /** Color treatment. */
  tone?: 'sun' | 'ink' | 'signal' | 'green' | 'paper';
  /** Extra classes for spacing. */
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<MarqueeProps['tone']>, string> = {
  sun: 'bg-sun text-ink',
  ink: 'bg-ink text-paper-light',
  signal: 'bg-signal text-paper-light',
  green: 'bg-green-forest text-paper-light',
  paper: 'bg-paper-light text-ink',
};

/** Repetitions of the phrase list inside each copy, so wide screens never see a gap. */
const ITEM_REPEAT_COUNT = 4;

/** Seconds one copy takes to scroll past; matches the base duration in globals.css. */
const SECONDS_PER_COPY = 32;

/**
 * Full-width scrolling strip inspired by playful sticker sheets.
 *
 * Each copy repeats the phrase list and is at least one viewport wide. The
 * strip scrolls by exactly one copy width, keeping the loop seamless on any
 * screen size. The duplicate copy is hidden from assistive technology and the
 * animation is disabled when the user prefers reduced motion.
 *
 * @param props - Phrases and color treatment
 * @returns The marquee strip
 *
 * @example
 * <Marquee items={['Rescatamos', 'Cuidamos', 'Buscamos un hogar']} />
 */
export default function Marquee({
  items,
  tone = 'sun',
  className = '',
}: MarqueeProps): React.ReactElement {
  const repeatedItems = Array.from({ length: ITEM_REPEAT_COUNT }, () => items).flat();

  const copy = (key: string): React.ReactElement => (
    <div key={key} className="flex min-w-[100vw] shrink-0 items-center justify-around">
      {repeatedItems.map((item, index) => (
        <span
          key={`${key}-${item}-${index}`}
          className="flex items-center gap-5 px-5 py-2.5 font-display text-base font-extrabold tracking-wide sm:text-lg"
        >
          {item}
          <PetsIcon size={18} color="currentColor" title="Huella" className="shrink-0" />
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`overflow-hidden border-y-2 border-ink/15 ${TONE_CLASSES[tone]} ${className}`}
      aria-hidden="true"
    >
      <div
        className="flex w-max animate-marquee motion-reduce:animate-none"
        style={{ animationDuration: `${SECONDS_PER_COPY * ITEM_REPEAT_COUNT}s` }}
      >
        {copy('first')}
        {copy('second')}
      </div>
    </div>
  );
}
