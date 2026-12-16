import type { ReactNode } from 'react';
import { POSTER_PILL_TONES, type PosterPillTone } from './posterStyles';

interface PosterPillProps {
  /** Pill color treatment. */
  tone: PosterPillTone;
  /** Leading icon renderer, receives the fitted pixel size. */
  icon: (size: number) => ReactNode;
  /** Pill text. */
  children: ReactNode;
  /** Text size in pixels. */
  fontSize: number;
  /** Optional scheme background color. */
  backgroundColor?: string;
  /** Optional scheme text color. */
  textColor?: string;
  /** Optional scheme border color. */
  borderColor?: string;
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
  backgroundColor,
  textColor,
  borderColor,
}: PosterPillProps): React.ReactElement {
  const toneClasses = POSTER_PILL_TONES[tone];
  const hasCustomColors = Boolean(backgroundColor && textColor);
  const borderWidth = Math.max(1, Math.round(fontSize * 0.12));
  const shadowSize = Math.max(1, Math.round(fontSize * 0.18));
  const iconSize = Math.max(5, Math.round(fontSize));

  return (
    <div
      style={{
        fontSize,
        gap: '0.28em',
        padding: '0.18em 0.55em',
        borderWidth,
        boxShadow: `0 ${shadowSize}px 0 rgb(36 31 25 / 0.16)`,
        ...(backgroundColor ? { backgroundColor } : {}),
        ...(textColor ? { color: textColor } : {}),
        ...(borderColor ? { borderColor } : {}),
      }}
      className={`inline-flex max-w-full items-center rounded-full border-solid font-extrabold leading-none ${
        hasCustomColors ? '' : toneClasses.container
      }`}
    >
      <span
        className={`flex shrink-0 items-center justify-center ${
          hasCustomColors ? '' : toneClasses.icon
        }`}
      >
        {icon(iconSize)}
      </span>
      <span className="min-w-0 break-words text-left leading-tight">{children}</span>
    </div>
  );
}
