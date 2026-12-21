import { hashString, mulberry32 } from '@/lib/random';

/**
 * Natures (Stage 12.1). Each captured Pokémon gets one of the 25 official natures, rolled
 * once from a fixed seed. PokéDaily has no battles, so a nature only tells the Pokémon's
 * tastes, by the official rule: the flavor of the stat it raises is its favorite, the
 * flavor of the stat it lowers is the one it hates. The 5 neutral natures have neither.
 * There are no official Brazilian Portuguese names, so the English ones are shown.
 */
export type Flavor = 'spicy' | 'dry' | 'sweet' | 'bitter' | 'sour';

export const FLAVOR_LABELS: Record<Flavor, string> = {
  spicy: 'picante',
  dry: 'seco',
  sweet: 'doce',
  bitter: 'amargo',
  sour: 'azedo',
};

export interface Nature {
  id: string;
  /** Official English name. */
  name: string;
  /** Favorite and hated flavor; absent on the neutral natures. */
  likes?: Flavor;
  dislikes?: Flavor;
}

type Stat = 'atk' | 'def' | 'spa' | 'spd' | 'spe';

/** The official flavor of each stat. */
const STAT_FLAVOR: Record<Stat, Flavor> = {
  atk: 'spicy',
  def: 'sour',
  spa: 'dry',
  spd: 'bitter',
  spe: 'sweet',
};

/** [name, stat raised, stat lowered], in the official order; equal stats are neutral. */
const TABLE: readonly [string, Stat, Stat][] = [
  ['Hardy', 'atk', 'atk'],
  ['Lonely', 'atk', 'def'],
  ['Brave', 'atk', 'spe'],
  ['Adamant', 'atk', 'spa'],
  ['Naughty', 'atk', 'spd'],
  ['Bold', 'def', 'atk'],
  ['Docile', 'def', 'def'],
  ['Relaxed', 'def', 'spe'],
  ['Impish', 'def', 'spa'],
  ['Lax', 'def', 'spd'],
  ['Timid', 'spe', 'atk'],
  ['Hasty', 'spe', 'def'],
  ['Serious', 'spe', 'spe'],
  ['Jolly', 'spe', 'spa'],
  ['Naive', 'spe', 'spd'],
  ['Modest', 'spa', 'atk'],
  ['Mild', 'spa', 'def'],
  ['Quiet', 'spa', 'spe'],
  ['Bashful', 'spa', 'spa'],
  ['Rash', 'spa', 'spd'],
  ['Calm', 'spd', 'atk'],
  ['Gentle', 'spd', 'def'],
  ['Sassy', 'spd', 'spe'],
  ['Careful', 'spd', 'spa'],
  ['Quirky', 'spd', 'spd'],
];

export const NATURES: readonly Nature[] = TABLE.map(([name, up, down]) =>
  up === down
    ? { id: name.toLowerCase(), name }
    : { id: name.toLowerCase(), name, likes: STAT_FLAVOR[up], dislikes: STAT_FLAVOR[down] },
);

const BY_ID = new Map(NATURES.map((n) => [n.id, n]));

export const natureById = (id: string | undefined): Nature | undefined =>
  id === undefined ? undefined : BY_ID.get(id);

export const isNatureId = (v: unknown): v is string => typeof v === 'string' && BY_ID.has(v);

/** The nature for a seed: each nature equally likely, the same seed always the same one. */
export function rollNature(seed: string): string {
  const rng = mulberry32(hashString(`${seed}:nature`));
  return NATURES[Math.floor(rng() * NATURES.length)]!.id;
}

/** "Gosta de picante · Não gosta de seco", or that it has no preference. */
export function tastesLabel(nature: Nature): string {
  if (!nature.likes || !nature.dislikes) return 'Sem preferência de sabor';
  return `Gosta de ${FLAVOR_LABELS[nature.likes]} · Não gosta de ${FLAVOR_LABELS[nature.dislikes]}`;
}
