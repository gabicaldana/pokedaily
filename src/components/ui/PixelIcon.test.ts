import { describe, expect, it } from 'vitest';
import { POKEBALL_SPRITE, SPRITE_PALETTE, spriteRuns } from '@/components/pixel/sprites';
import { PIXEL_ICONS, PIXEL_ICON_NAMES } from './PixelIcon';

const ALL = [
  ...PIXEL_ICON_NAMES.map((n) => [n, PIXEL_ICONS[n]] as const),
  ['pokeball', POKEBALL_SPRITE] as const,
];

describe('pixel sprites', () => {
  it.each(ALL)('%s is a rectangle using only palette keys', (_name, map) => {
    const width = map[0]!.length;
    for (const row of map) {
      expect(row).toHaveLength(width);
      for (const ch of row) {
        if (ch !== '.') expect(SPRITE_PALETTE).toHaveProperty(ch);
      }
    }
  });

  it('merges horizontal runs', () => {
    expect(spriteRuns(['KKw.', '.KK.'])).toEqual([
      { x: 0, y: 0, w: 2, c: 'K' },
      { x: 2, y: 0, w: 1, c: 'w' },
      { x: 1, y: 1, w: 2, c: 'K' },
    ]);
  });
});
