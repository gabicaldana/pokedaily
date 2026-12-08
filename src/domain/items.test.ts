import { describe, expect, it } from 'vitest';
import evolutionItems from '@/data/evolution-items.json';
import { DROPPABLE_ITEMS, ITEM_DROP_CHANCE, itemPool, rollItemDrop } from './items';

describe('items', () => {
  it('only drops items that exist in the evolution data', () => {
    const known = new Set(Object.keys(evolutionItems));
    expect(DROPPABLE_ITEMS.filter((i) => !known.has(i))).toEqual([]);
  });

  it('builds the pool from all the types', () => {
    expect(itemPool(['ice'])).toEqual(['ice-stone']);
    expect(itemPool(['ghost', 'dark'])).toContain('razor-claw');
    expect(itemPool(['shadow'])).toEqual([]);
  });

  it('is deterministic per user and day', () => {
    for (let d = 1; d <= 28; d++) {
      const key = `2026-02-${String(d).padStart(2, '0')}`;
      expect(rollItemDrop('ash', key, ['fire'])).toBe(rollItemDrop('ash', key, ['fire']));
    }
  });

  it('drops about ITEM_DROP_CHANCE of the time, always from the pool', () => {
    let drops = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const item = rollItemDrop(`user-${i}`, '2026-12-08', ['water', 'grass']);
      if (item) {
        drops++;
        expect(itemPool(['water', 'grass'])).toContain(item);
      }
    }
    expect(drops / n).toBeGreaterThan(ITEM_DROP_CHANCE - 0.03);
    expect(drops / n).toBeLessThan(ITEM_DROP_CHANCE + 0.03);
  });

  it('never drops for types with no items', () => {
    expect(rollItemDrop('ash', '2026-12-08', [], 1)).toBeNull();
  });
});
