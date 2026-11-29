interface PosterBoneBannerProps {
  /** Banner text. */
  text: string;
  /** Base font size in pixels. */
  fontSize: number;
  /** Bone fill color. */
  fill: string;
  /** Text color. */
  textColor: string;
}

/**
 * Bone-shaped ribbon used below the animal name.
 *
 * The shape is inline SVG so html2canvas-pro captures it without external assets.
 *
 * @param props - Text, size and colors
 * @returns The rendered bone banner
 *
 * @example
 * <PosterBoneBanner text="EN ADOPCIÓN" fontSize={26} fill="#28551f" textColor="#fffdf7" />
 */
export default function PosterBoneBanner({
  text,
  fontSize,
  fill,
  textColor,
}: PosterBoneBannerProps): React.ReactElement {
  const fittedFontSize = Math.max(
    12,
    Math.round(fontSize * Math.min(1, 12 / Math.max(12, text.length)))
  );
  const height = Math.round(fittedFontSize * 2.8);

  return (
    <div className="relative w-full -rotate-1" style={{ height }}>
      <svg
        viewBox="0 0 400 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <path
          d="M58 22C31 22 14 36 14 50C14 64 31 78 58 78C70 78 78 73 84 70L316 70C322 73 330 78 342 78C369 78 386 64 386 50C386 36 369 22 342 22C330 22 322 27 316 30L84 30C78 27 70 22 58 22Z"
          fill={fill}
          stroke="#fffdf7"
          strokeWidth="8"
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10 flex h-full items-center justify-center px-10">
        <span
          style={{ color: textColor, fontSize: fittedFontSize }}
          className="max-w-full truncate text-center font-display font-extrabold uppercase leading-none tracking-tight"
        >
          {text}
        </span>
      </div>
    </div>
  );
}
