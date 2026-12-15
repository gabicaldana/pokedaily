import { describe, expect, it } from 'vitest';
import { DROPPABLE_ITEMS } from './items';
import { ITEM_PRICE, SHOP_ITEMS, STONE_PRICE, STONES, isStone, itemPrice } from './shop';

describe('shop', () => {
  it('sells every item that can drop, stones first, each once', () => {
    expect(new Set(SHOP_ITEMS).size).toBe(SHOP_ITEMS.length);
    expect([...SHOP_ITEMS].sort()).toEqual([...DROPPABLE_ITEMS].sort());
    const firstOther = SHOP_ITEMS.findIndex((i) => !isStone(i));
    expect(SHOP_ITEMS.slice(0, firstOther).every(isStone)).toBe(true);
    expect(SHOP_ITEMS.slice(firstOther).some(isStone)).toBe(false);
    for (const stone of STONES) expect(DROPPABLE_ITEMS).toContain(stone);
  });

  it('charges 10 for a stone and 20 for anything else', () => {
    expect(itemPrice('fire-stone')).toBe(STONE_PRICE);
    expect(STONE_PRICE).toBe(10);
    const other = SHOP_ITEMS.find((i) => !isStone(i))!;
    expect(itemPrice(other)).toBe(ITEM_PRICE);
    expect(ITEM_PRICE).toBe(20);
    expect(itemPrice('master-ball')).toBeNull();
  });
});
