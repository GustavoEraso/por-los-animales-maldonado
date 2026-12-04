'use client';

import { useEffect, useRef, useState } from 'react';

interface PosterStickerTextProps {
  /** Text to render. */
  text: string;
  /** Fill color of the text. */
  fillColor: string;
  /** Color of the inner outline. */
  outlineColor: string;
  /** Color of the outer sticker border. */
  outerColor: string;
  /** Width of the inner outline stroke in pixels. */
  outlineWidth: number;
  /** Width of the outer border stroke in pixels. */
  outerWidth: number;
  /** Font size in pixels. */
  fontSize: number;
  /** Extra space between characters in em units. */
  letterSpacing?: number;
  /** Extra layout classes for the wrapper. */
  className?: string;
}

/** Resolution multiplier used for the canvas bitmap. */
const RENDER_SCALE = 4;

/** Font stack shared by the poster text. */
const POSTER_FONT_FAMILY = '"Baloo 2", "Trebuchet MS", sans-serif';

/**
 * Poster text with a two-tone sticker outline drawn on a canvas.
 *
 * Canvas keeps the preview and the html2canvas capture pixel-identical: the
 * downloaded image copies the canvas bitmap instead of re-rendering the text.
 * The outline is drawn with real strokes, so no text shadows are needed, and
 * each character is positioned manually to control the letter spacing.
 *
 * @param props - Text, colors, stroke widths, size and letter spacing
 * @returns The canvas sticker text
 *
 * @example
 * <PosterStickerText
 *   text="Tank"
 *   fillColor="#ffd21e"
 *   outlineColor="#241f19"
 *   outerColor="#fffdf7"
 *   outlineWidth={6}
 *   outerWidth={12}
 *   fontSize={96}
 *   letterSpacing={0.1}
 * />
 */
export default function PosterStickerText({
  text,
  fillColor,
  outlineColor,
  outerColor,
  outlineWidth,
  outerWidth,
  fontSize,
  letterSpacing = 0,
  className = '',
}: PosterStickerTextProps): React.ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const updateWidth = (): void => {
      setAvailableWidth(wrapper.clientWidth);
    };

    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(wrapper);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || availableWidth <= 0) return;

    let cancelled = false;

    const draw = (): void => {
      if (cancelled) return;

      const context = canvas.getContext('2d');
      if (!context) return;

      const textWidth = availableWidth - outerWidth - 2;
      const family = POSTER_FONT_FAMILY;

      /**
       * Measures a text line with manual letter spacing.
       *
       * @param value - Text to measure
       * @param size - Font size in pixels
       * @returns The line width in pixels
       */
      const measureLine = (value: string, size: number): number => {
        context.font = `800 ${size}px ${family}`;
        const characters = Array.from(value);
        const glyphWidth = characters.reduce(
          (total, character) => total + context.measureText(character).width,
          0
        );
        const spacing = letterSpacing * size * Math.max(0, characters.length - 1);

        return glyphWidth + spacing;
      };

      let fittedSize = fontSize;
      let lineWidth = measureLine(text, fittedSize);
      const minimumSize = Math.max(10, Math.round(fontSize * 0.45));

      while (lineWidth > textWidth && fittedSize > minimumSize) {
        fittedSize = Math.max(minimumSize, Math.floor(fittedSize * (textWidth / lineWidth)));
        lineWidth = measureLine(text, fittedSize);
      }

      context.font = `800 ${fittedSize}px ${family}`;
      const metrics = context.measureText(text);
      const ascent = Math.max(metrics.actualBoundingBoxAscent || 0, fittedSize * 0.72);
      const descent = Math.max(metrics.actualBoundingBoxDescent || 0, 0);
      const displayHeight = Math.ceil(ascent + descent + outerWidth + 2);
      const characters = Array.from(text);
      const spacing = letterSpacing * fittedSize;
      const advances = characters.map((character) => context.measureText(character).width);
      const totalWidth =
        advances.reduce((total, advance) => total + advance, 0) +
        spacing * Math.max(0, characters.length - 1);
      const baselineY = 1 + outerWidth / 2 + ascent;

      canvas.width = Math.round(availableWidth * RENDER_SCALE);
      canvas.height = Math.round(displayHeight * RENDER_SCALE);
      canvas.style.height = `${displayHeight}px`;

      context.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
      context.clearRect(0, 0, availableWidth, displayHeight);
      context.font = `800 ${fittedSize}px ${family}`;
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';
      context.lineJoin = 'round';
      context.miterLimit = 2;

      /**
       * Draws every character with the current stroke or fill style.
       *
       * @param drawCharacter - Draws one character at the given x position
       */
      const drawCharacters = (drawCharacter: (character: string, x: number) => void): void => {
        let currentX = (availableWidth - totalWidth) / 2;

        characters.forEach((character, index) => {
          drawCharacter(character, currentX);
          currentX += advances[index] + spacing;
        });
      };

      context.strokeStyle = outerColor;
      context.lineWidth = outerWidth;
      drawCharacters((character, x) => context.strokeText(character, x, baselineY));

      context.strokeStyle = outlineColor;
      context.lineWidth = outlineWidth;
      drawCharacters((character, x) => context.strokeText(character, x, baselineY));

      context.fillStyle = fillColor;
      drawCharacters((character, x) => context.fillText(character, x, baselineY));
    };

    const fontSpec = `800 ${fontSize}px ${POSTER_FONT_FAMILY}`;

    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts
        .load(fontSpec)
        .then(() => draw())
        .catch(() => draw());
    } else {
      draw();
    }

    return () => {
      cancelled = true;
    };
  }, [
    availableWidth,
    fillColor,
    fontSize,
    letterSpacing,
    outlineColor,
    outlineWidth,
    outerColor,
    outerWidth,
    text,
  ]);

  return (
    <div ref={wrapperRef} className={`w-full ${className}`}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={text}
        className="block w-full"
        style={{ height: Math.ceil(fontSize * 1.2) }}
      />
    </div>
  );
}
