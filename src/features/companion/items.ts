import evolutionItems from '@/data/evolution-items.json';
import { useTerms } from '@/features/pokemon/queries';

const ITEM_SPRITES: Record<string, { sprite: string | null }> = evolutionItems;

/** Official PT-BR item name when there is one, the English one otherwise. */
export function useItemName(item: string | undefined) {
  const terms = useTerms().data;
  if (!item) return undefined;
  const text = terms?.item(item);
  return { text: text?.text ?? item, lang: text?.lang === 'en' ? 'en' : undefined };
}

/** The item's 24×24 game sprite, if the data has one. */
export const itemSprite = (item: string) => ITEM_SPRITES[item]?.sprite ?? null;
