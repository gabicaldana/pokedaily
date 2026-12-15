import { evolutions, type Requirement } from './evolutionRules';

/**
 * Evolution items by kind, for the shop filters and the item page. Our own grouping:
 * stones are used directly, "held" items are carried while evolving (trade evolutions
 * become days as the companion), sweets and apples are given to the Pokémon, and relics
 * are the rare objects of the newer generations.
 */
export type ItemCategory = 'stone' | 'held' | 'sweet' | 'relic';

export const ITEM_CATEGORIES: readonly ItemCategory[] = ['stone', 'held', 'sweet', 'relic'];

export const ITEM_CATEGORY_LABELS: Record<ItemCategory, string> = {
  stone: 'Pedras',
  held: 'Para segurar',
  sweet: 'Doces e maçãs',
  relic: 'Relíquias',
};

const BY_CATEGORY: Record<ItemCategory, readonly string[]> = {
  stone: [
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
  ],
  held: [
    'kings-rock',
    'metal-coat',
    'dragon-scale',
    'up-grade',
    'dubious-disc',
    'protector',
    'electirizer',
    'magmarizer',
    'reaper-cloth',
    'deep-sea-tooth',
    'deep-sea-scale',
    'prism-scale',
    'sachet',
    'whipped-dream',
    'oval-stone',
    'razor-claw',
    'razor-fang',
  ],
  sweet: [
    'sweet-apple',
    'tart-apple',
    'syrupy-apple',
    'strawberry-sweet',
    'berry-sweet',
    'love-sweet',
    'star-sweet',
    'clover-sweet',
    'flower-sweet',
    'ribbon-sweet',
  ],
  relic: [
    'cracked-pot',
    'chipped-pot',
    'unremarkable-teacup',
    'masterpiece-teacup',
    'auspicious-armor',
    'malicious-armor',
    'black-augurite',
    'peat-block',
    'scroll-of-darkness',
    'scroll-of-waters',
    'metal-alloy',
  ],
};

const CATEGORY_OF = new Map<string, ItemCategory>(
  ITEM_CATEGORIES.flatMap((c) => BY_CATEGORY[c].map((item) => [item, c] as const)),
);

/** The stones in their fixed order (the shop shows them first). */
export const STONE_ITEMS = BY_CATEGORY.stone;

/** Every item listed above, category by category. */
export const CATALOG_ITEMS: readonly string[] = ITEM_CATEGORIES.flatMap((c) => BY_CATEGORY[c]);

export const itemCategory = (item: string): ItemCategory | undefined => CATEGORY_OF.get(item);

export const isCatalogItem = (item: string) => CATEGORY_OF.has(item);

/** One way of evolving that spends the item. */
export interface ItemWay {
  from: number;
  to: number;
  requirement: Requirement;
}

/** Every way of evolving (in the app's rules) that spends `item`, by National Dex number. */
export function waysWithItem(item: string): ItemWay[] {
  return evolutions
    .flatMap((e) =>
      e.requirements
        .filter((r) => r.item === item)
        .map((requirement) => ({ from: e.from, to: e.to, requirement })),
    )
    .sort((a, b) => a.from - b.from || a.to - b.to);
}
