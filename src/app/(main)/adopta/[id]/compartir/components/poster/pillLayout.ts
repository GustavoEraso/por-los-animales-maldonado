/** Horizontal alignment for the pill block. */
export type PillAlignment = 'left' | 'center' | 'right';

/** Allowed horizontal and vertical offsets for the pill block. */
export interface PillOffsetLimits {
  x: number;
  y: number;
}

/**
 * Returns the offset limits for a poster.
 *
 * The full poster width and height are allowed, so the pill block can be moved
 * from one edge to the other. Clipping at the poster border is expected.
 *
 * @param width - Poster width in pixels
 * @param height - Poster height in pixels
 * @returns Offset limits per axis
 */
export function getPillOffsetLimits(width: number, height: number): PillOffsetLimits {
  return {
    x: Math.max(1, Math.round(width)),
    y: Math.max(1, Math.round(height)),
  };
}

/**
 * Clamps a pill offset to the allowed range.
 *
 * @param value - Requested offset in pixels
 * @param limit - Maximum absolute offset
 * @returns The clamped offset
 */
export function clampPillOffset(value: number, limit: number): number {
  return Math.round(Math.min(limit, Math.max(-limit, value)));
}
