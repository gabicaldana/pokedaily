import { describe, expect, it } from 'vitest';
import { alphaBounds, deviceScale, integerScale } from './spriteCrop';

function image(width: number, height: number, opaque: [number, number][]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of opaque) data[(y * width + x) * 4 + 3] = 255;
  return data;
}

describe('alphaBounds', () => {
  it('finds the box around opaque pixels', () => {
    const data = image(6, 5, [
      [2, 1],
      [4, 3],
    ]);
    expect(alphaBounds(data, 6, 5)).toEqual({ x: 2, y: 1, w: 3, h: 3 });
  });

  it('returns null for a fully transparent image', () => {
    expect(alphaBounds(image(4, 4, []), 4, 4)).toBeNull();
  });
});

describe('integerScale', () => {
  it('uses the largest whole zoom that fits', () => {
    expect(integerScale({ w: 40, h: 50 }, { w: 300, h: 260 })).toBe(5);
  });

  it('caps tiny sprites and never goes below 1×', () => {
    expect(integerScale({ w: 10, h: 10 }, { w: 300, h: 300 })).toBe(8);
    expect(integerScale({ w: 96, h: 96 }, { w: 50, h: 50 })).toBe(1);
  });
});

describe('deviceScale', () => {
  it('uses whole device pixels per art pixel on fractional screens', () => {
    // 40 px sprite in a 64 px box at 2.625×: 64 / 40 * 2.625 = 4.2 → 4 device px per pixel.
    expect(deviceScale({ w: 40, h: 30 }, { w: 64, h: 64 }, 2.625)).toBe(4);
  });

  it('caps the zoom and never goes below one device pixel', () => {
    expect(deviceScale({ w: 10, h: 10 }, { w: 300, h: 300 }, 2, 3)).toBe(6);
    expect(deviceScale({ w: 200, h: 200 }, { w: 50, h: 50 }, 1)).toBe(1);
  });
});
