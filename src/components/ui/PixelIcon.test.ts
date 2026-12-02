import { describe, expect, it } from 'vitest';
import { POKEBALL_SPRITE, SPRITE_PALETTE, spriteRuns } from '@/components/pixel/sprites';
import { PIXEL_ICON_NAMES, pixelIconSprite } from '@/components/pixel/icons';

const ALL = [
  ...PIXEL_ICON_NAMES.map((n) => [n, pixelIconSprite(n)] as const),
  ['logo', { map: POKEBALL_SPRITE, palette: SPRITE_PALETTE }] as const,
];

describe('pixel sprites', () => {
  it.each(ALL)('%s is a 16×16 grid using only its palette keys', (_name, { map, palette }) => {
    expect(map).toHaveLength(16);
    for (const row of map) {
      expect(row).toHaveLength(16);
      for (const ch of row) {
        if (ch !== '.') expect(palette).toHaveProperty(ch);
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
