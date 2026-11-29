import type { ReactNode } from 'react';
import { POSTER_PILL_TONES, type PosterPillTone } from './posterStyles';

interface PosterPillProps {
  /** Pill color treatment. */
  tone: PosterPillTone;
  /** Leading icon. */
  icon: ReactNode;
  /** Pill text. */
  children: ReactNode;
  /** Text size in pixels. */
  fontSize: number;
}

/**
 * Rounded information pill used on the adoption poster.
 *
 * @param props - Tone, icon, text and size
 * @returns The rendered pill
 *
 * @example
 * <PosterPill tone="sun" icon={<CalendarIcon size={16} />} fontSize={18}>
 *   3 meses
 * </PosterPill>
 */
export default function PosterPill({
  tone,
  icon,
  children,
  fontSize,
}: PosterPillProps): React.ReactElement {
  const toneClasses = POSTER_PILL_TONES[tone];

  return (
    <div
      style={{ fontSize }}
      className={`inline-flex max-w-full items-center gap-2 rounded-full border-2 px-3 py-1.5 font-extrabold leading-tight shadow-[0_3px_0_rgb(36_31_25_/_0.16)] ${toneClasses.container}`}
    >
      <span className={`flex shrink-0 items-center justify-center ${toneClasses.icon}`}>
        {icon}
      </span>
      <span className="min-w-0 break-words text-left">{children}</span>
    </div>
  );
}
