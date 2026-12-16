import PosterStickerText from './PosterStickerText';

interface PosterTitleProps {
  /** Title text. */
  text: string;
  /** Font size in pixels. */
  fontSize: number;
  /** Text color. */
  textColor: string;
  /** Outline color for readability over the photo. */
  outlineColor: string;
}

/**
 * Sticker title text used below the animal name.
 *
 * @param props - Text, size and colors
 * @returns The rendered title
 *
 * @example
 * <PosterTitle text="EN ADOPCIÓN" fontSize={20} textColor="#fffdf7" outlineColor="#241f19" />
 */
export default function PosterTitle({
  text,
  fontSize,
  textColor,
  outlineColor,
}: PosterTitleProps): React.ReactElement {
  const fittedFontSize = Math.max(
    12,
    Math.round(fontSize * Math.min(1, 18 / Math.max(18, text.length)))
  );

  return (
    <PosterStickerText
      text={text}
      fillColor={textColor}
      outlineColor={outlineColor}
      outerColor="#fffdf7"
      outlineWidth={4}
      outerWidth={8}
      fontSize={fittedFontSize}
      letterSpacing={0.16}
      className=""
    />
  );
}
