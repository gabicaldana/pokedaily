export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bounding box of the non-transparent pixels in RGBA image data, or null when
 * the image is fully transparent. Game sprites sit in a 96×96 canvas with lots
 * of empty space, so cropping lets us scale the Pokémon itself.
 */
export function alphaBounds(
  data: ArrayLike<number>,
  width: number,
  height: number,
  threshold = 8,
): Bounds | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Largest whole-number zoom that fits `content` inside `box` (pixels stay square). */
export function integerScale(
  content: { w: number; h: number },
  box: { w: number; h: number },
  max = 8,
): number {
  const fit = Math.floor(Math.min(box.w / content.w, box.h / content.h));
  return Math.max(1, Math.min(max, fit));
}

/**
 * Zoom in DEVICE pixels: how many physical pixels each sprite pixel gets. Being a whole
 * number of device pixels, every art pixel renders as an identical square even on
 * fractional screens (e.g. 2.625×), where a whole CSS zoom would still look uneven.
 * `maxCss` caps the zoom in CSS pixels so tiny Pokémon don't turn into giant blocks.
 */
export function deviceScale(
  content: { w: number; h: number },
  box: { w: number; h: number },
  dpr: number,
  maxCss = 8,
): number {
  const fit = Math.floor(Math.min(box.w / content.w, box.h / content.h) * dpr);
  return Math.max(1, Math.min(Math.floor(maxCss * dpr), fit));
}
