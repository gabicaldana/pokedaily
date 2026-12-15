import { DROPPABLE_ITEMS } from './items';

/**
 * The shop sells the evolution items that can also drop when capturing (domain/items):
 * the evolution stones for 10 coins and every other item for 20.
 */
export const STONES: readonly string[] = [
  'fire-stone',
  'water-stone',
  'thunder-stone',
  'leaf-stone',
  'moon-stone',
  'sun-stone',
  'shiny-stone',
  'dusk-stone',
  'dawn-stone',
  'ice-stone',
];

export const STONE_PRICE = 10;
export const ITEM_PRICE = 20;

const STONE_SET = new Set(STONES);

/** Everything on sale: the stones in the order above, then the other items A–Z. */
export const SHOP_ITEMS: readonly string[] = [
  ...STONES.filter((s) => DROPPABLE_ITEMS.includes(s)),
  ...DROPPABLE_ITEMS.filter((i) => !STONE_SET.has(i)),
];

const SHOP_SET = new Set(SHOP_ITEMS);

export const isStone = (item: string) => STONE_SET.has(item);

export const isOnSale = (item: string) => SHOP_SET.has(item);

/** Today's price, or null when the item isn't sold. */
export function itemPrice(item: string): number | null {
  if (!SHOP_SET.has(item)) return null;
  return STONE_SET.has(item) ? STONE_PRICE : ITEM_PRICE;
}
