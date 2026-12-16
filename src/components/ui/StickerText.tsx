import React from 'react';

type StickerTextTag = 'span' | 'h1' | 'h2' | 'h3' | 'p';
type StickerTone = 'yellow' | 'white' | 'green' | 'pink' | 'ink';
type StickerTextSize = 'default' | 'sm';

interface StickerTextProps {
  /** Text rendered as a plotter-cut sticker. */
  text: string;
  /** Semantic tag used for the wrapper. */
  as?: StickerTextTag;
  /** Fill color of the letters. */
  tone?: StickerTone;
  /** Stroke thickness preset. */
  size?: StickerTextSize;
  /** Extra typography and positioning classes. */
  className?: string;
  /** Optional anchor id. */
  id?: string;
}

/**
 * Renders text with a clean, vector-based sticker outline.
 *
 * Two pseudo-elements draw the inner and outer strokes with
 * `-webkit-text-stroke`, while the visible fill sits on top. This avoids the
 * rough corners produced by stacking many text shadows around the glyphs.
 *
 * @param props - Text, semantic tag, tone and layout classes
 * @returns The layered sticker text
 *
 * @example
 * <StickerText as="h2" text="Nuestros rescatados" tone="yellow" />
 */
export default function StickerText({
  text,
  as = 'span',
  tone = 'yellow',
  size = 'default',
  className = '',
  id,
}: StickerTextProps): React.ReactElement {
  const Tag = as;

  return (
    <Tag
      id={id}
      data-text={text}
      className={`sticker-3d sticker-3d-${tone} ${
        size === 'sm' ? 'sticker-3d-sm' : ''
      } ${className}`}
    >
      <span className="sticker-3d-fill">{text}</span>
    </Tag>
  );
}
