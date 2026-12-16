import React from 'react';

interface StickerProps {
  children: React.ReactNode;
  /** Background color of the sticker. */
  tone?: 'sun' | 'signal' | 'paper' | 'ink' | 'green';
  /** Slight rotation used to break the grid. */
  rotate?: '-2' | '0' | '1' | '2';
  /** Extra classes for positioning. */
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<StickerProps['tone']>, string> = {
  sun: 'bg-sun text-ink',
  signal: 'bg-signal text-paper-light',
  paper: 'bg-paper-light text-ink',
  ink: 'bg-ink text-paper-light',
  green: 'bg-green-forest text-paper-light',
};

const ROTATION_CLASSES: Record<NonNullable<StickerProps['rotate']>, string> = {
  '-2': '-rotate-2',
  '0': 'rotate-0',
  '1': 'rotate-1',
  '2': 'rotate-2',
};

/**
 * Small rotated label used as a visual accent.
 *
 * @param props - Sticker content and tone
 * @returns The sticker element
 *
 * @example
 * <Sticker tone="signal" rotate="-2">Adopción</Sticker>
 */
export default function Sticker({
  children,
  tone = 'sun',
  rotate = '-2',
  className = '',
}: StickerProps): React.ReactElement {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full border-[3px] border-paper-light px-3.5 py-1 text-[11px] font-extrabold uppercase leading-tight tracking-[0.08em] shadow-sticker-sm ${TONE_CLASSES[tone]} ${ROTATION_CLASSES[rotate]} ${className}`}
    >
      {children}
    </span>
  );
}
