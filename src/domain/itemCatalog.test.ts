import { describe, expect, it } from 'vitest';
import evolutionItems from '@/data/evolution-items.json';
import { CATALOG_ITEMS, itemCategory, waysWithItem } from './itemCatalog';
import { DROPPABLE_ITEMS } from './items';

describe('item catalog', () => {
  it('puts every evolution item in exactly one category', () => {
    expect(new Set(CATALOG_ITEMS).size).toBe(CATALOG_ITEMS.length);
    expect([...CATALOG_ITEMS].sort()).toEqual(Object.keys(evolutionItems).sort());
  });

  it('knows every item that can drop', () => {
    for (const item of DROPPABLE_ITEMS) expect(itemCategory(item), item).toBeDefined();
  });

  it('lists the ways that spend an item, with what else they ask', () => {
    expect(waysWithItem('water-stone').map((w) => [w.from, w.to])).toContainEqual([133, 134]);
    const onix = waysWithItem('metal-coat').find((w) => w.from === 95);
    expect(onix).toEqual({ from: 95, to: 208, requirement: { days: 3, item: 'metal-coat' } });
    const happiny = waysWithItem('oval-stone');
    expect(happiny).toEqual([
      { from: 440, to: 113, requirement: { days: 3, item: 'oval-stone', time: 'day' } },
    ]);
  });

  it('every item that can drop is spent by some way', () => {
    for (const item of DROPPABLE_ITEMS) expect(waysWithItem(item).length, item).toBeGreaterThan(0);
  });
});
