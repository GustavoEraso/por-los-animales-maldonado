const STICKER_TILT_CLASSES = [
  '-rotate-2',
  '-rotate-1',
  'rotate-0',
  'rotate-1',
  'rotate-2',
] as const;

/**
 * Returns a stable, random-looking tilt for a sticker card.
 *
 * Using a stable seed keeps the server and client markup identical, so the
 * cards look hand-placed without causing hydration mismatches.
 *
 * @param seed - Stable value used to pick the tilt
 * @returns A Tailwind rotation class
 */
export function getStickerTilt(seed: string): (typeof STICKER_TILT_CLASSES)[number] {
  let hash = 0;

  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  }

  return STICKER_TILT_CLASSES[Math.abs(hash) % STICKER_TILT_CLASSES.length];
}
