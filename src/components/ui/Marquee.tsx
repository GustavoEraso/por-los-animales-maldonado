import React from 'react';

interface MarqueeProps {
  /** Phrases repeated across the strip. */
  items: string[];
  /** Color treatment. */
  tone?: 'sun' | 'ink' | 'signal' | 'green';
  /** Extra classes for spacing. */
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<MarqueeProps['tone']>, string> = {
  sun: 'bg-sun text-ink',
  ink: 'bg-ink text-paper',
  signal: 'bg-signal text-white',
  green: 'bg-green-forest text-paper',
};

/**
 * Full-width scrolling strip inspired by printed posters.
 *
 * The duplicate copy is hidden from assistive technology and the animation is
 * disabled when the user prefers reduced motion.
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
  const copy = (key: string): React.ReactElement => (
    <div key={key} className="flex shrink-0 items-center">
      {items.map((item, index) => (
        <span
          key={`${key}-${item}-${index}`}
          className="flex items-center gap-6 px-6 py-2 font-display text-sm uppercase tracking-[0.14em] sm:text-base"
        >
          {item}
          <span aria-hidden="true" className="text-signal">
            ✦
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`overflow-hidden border-y-2 border-ink ${TONE_CLASSES[tone]} ${className}`}
      aria-hidden="true"
    >
      <div className="flex w-max animate-marquee motion-reduce:animate-none">
        {copy('first')}
        {copy('second')}
      </div>
    </div>
  );
}
