import { isPokemonType, type LocalizedText, type PokemonType } from '@/domain/models';

/**
 * Names and data for moves, abilities and items.
 *
 * English data comes from src/data/{moves,abilities}.json (scripts/build-moves-abilities.ts).
 * PT-BR names come from src/data/i18n/*-pt-BR.json (scripts/build-terms-pt.ts), which only
 * hold OFFICIAL Brazilian names, each tagged with its source. Anything missing there is
 * shown in English (lang="en"), never translated by us.
 */

type MoveRow = [
  en: string,
  type: string,
  cls: number,
  power: number | null,
  acc: number | null,
  pp: number | null,
];
type AbilityRow = [en: string, description: string];
type PtName = { n: string; s: string };
type PtDesc = { d: string; s: string };

export type DamageClass = 'physical' | 'special' | 'status';
const CLASSES: DamageClass[] = ['physical', 'special', 'status'];

export interface MoveInfo {
  name: string;
  label: LocalizedText;
  type: PokemonType | null;
  damageClass: DamageClass;
  power: number | null;
  accuracy: number | null;
  pp: number | null;
}

export interface AbilityInfo {
  name: string;
  label: LocalizedText;
  description: LocalizedText | null;
}

export interface Terms {
  move(name: string): MoveInfo;
  ability(name: string): AbilityInfo;
  item(name: string): LocalizedText;
}

const titleCase = (slug: string) =>
  slug
    .split('-')
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(' ');

const pt = (entry: PtName | undefined): LocalizedText | null =>
  entry ? { text: entry.n, lang: 'pt-BR' } : null;

export function createTerms(data: {
  moves: Record<string, MoveRow>;
  abilities: Record<string, AbilityRow>;
  movesPt: Record<string, PtName>;
  abilitiesPt: Record<string, PtName>;
  abilitiesDescPt: Record<string, PtDesc>;
  itemsPt: Record<string, PtName>;
  /** English names of evolution items (src/data/evolution-items.json). */
  itemsEn?: Record<string, { en: string }>;
}): Terms {
  return {
    move(name) {
      const row = data.moves[name];
      const type = row?.[1] ?? '';
      return {
        name,
        label: pt(data.movesPt[name]) ?? { text: row?.[0] ?? titleCase(name), lang: 'en' },
        type: isPokemonType(type) ? type : null,
        damageClass: CLASSES[row?.[2] ?? 2] ?? 'status',
        power: row?.[3] ?? null,
        accuracy: row?.[4] ?? null,
        pp: row?.[5] ?? null,
      };
    },
    ability(name) {
      const row = data.abilities[name];
      const descPt = data.abilitiesDescPt[name];
      return {
        name,
        label: pt(data.abilitiesPt[name]) ?? { text: row?.[0] ?? titleCase(name), lang: 'en' },
        description: descPt
          ? { text: descPt.d, lang: 'pt-BR', translated: descPt.s === 'pd' }
          : row?.[1]
            ? { text: row[1], lang: 'en' }
            : null,
      };
    },
    item(name) {
      return (
        pt(data.itemsPt[name]) ?? { text: data.itemsEn?.[name]?.en ?? titleCase(name), lang: 'en' }
      );
    },
  };
}

/** Loads every table as separate lazy chunks (cached by the service worker). */
export async function loadTerms(): Promise<Terms> {
  const [moves, abilities, movesPt, abilitiesPt, abilitiesDescPt, itemsPt, itemsEn] =
    await Promise.all([
      import('@/data/moves.json'),
      import('@/data/abilities.json'),
      import('@/data/i18n/moves-pt-BR.json'),
      import('@/data/i18n/abilities-pt-BR.json'),
      import('@/data/i18n/abilities-desc-pt-BR.json'),
      import('@/data/i18n/items-pt-BR.json'),
      import('@/data/evolution-items.json'),
    ]);
  return createTerms({
    moves: moves.default as unknown as Record<string, MoveRow>,
    abilities: abilities.default as unknown as Record<string, AbilityRow>,
    movesPt: movesPt.default as Record<string, PtName>,
    abilitiesPt: abilitiesPt.default as Record<string, PtName>,
    abilitiesDescPt: abilitiesDescPt.default as Record<string, PtDesc>,
    itemsPt: itemsPt.default as Record<string, PtName>,
    itemsEn: itemsEn.default,
  });
}
