import { hashString, mulberry32 } from '@/lib/random';
import type { Gender } from './models';

/**
 * Natures (Stage 12.1). Each captured Pokémon gets one of the 25 official natures, rolled
 * once from a fixed seed. PokéDaily has no battles, so a nature only tells the Pokémon's
 * tastes, by the official rule: the flavor of the stat it raises is its favorite, the
 * flavor of the stat it lowers is the one it hates. The 5 neutral natures have neither.
 * There are no official Brazilian Portuguese names: PokéDaily uses its own, agreeing with
 * the Pokémon's gender (masculine for genderless ones, like "o Pokémon").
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
  /** PokéDaily's Portuguese name, masculine and feminine. */
  pt: { male: string; female: string };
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

/**
 * [name, masculine, feminine, stat raised, stat lowered], in the official order; equal
 * stats are neutral.
 */
const TABLE: readonly [string, string, string, Stat, Stat][] = [
  ['Hardy', 'Robusto', 'Robusta', 'atk', 'atk'],
  ['Lonely', 'Solitário', 'Solitária', 'atk', 'def'],
  ['Brave', 'Corajoso', 'Corajosa', 'atk', 'spe'],
  ['Adamant', 'Firme', 'Firme', 'atk', 'spa'],
  ['Naughty', 'Malcriado', 'Malcriada', 'atk', 'spd'],
  ['Bold', 'Ousado', 'Ousada', 'def', 'atk'],
  ['Docile', 'Dócil', 'Dócil', 'def', 'def'],
  ['Relaxed', 'Relaxado', 'Relaxada', 'def', 'spe'],
  ['Impish', 'Travesso', 'Travessa', 'def', 'spa'],
  ['Lax', 'Desleixado', 'Desleixada', 'def', 'spd'],
  ['Timid', 'Tímido', 'Tímida', 'spe', 'atk'],
  ['Hasty', 'Apressado', 'Apressada', 'spe', 'def'],
  ['Serious', 'Sério', 'Séria', 'spe', 'spe'],
  ['Jolly', 'Alegre', 'Alegre', 'spe', 'spa'],
  ['Naive', 'Ingênuo', 'Ingênua', 'spe', 'spd'],
  ['Modest', 'Modesto', 'Modesta', 'spa', 'atk'],
  ['Mild', 'Suave', 'Suave', 'spa', 'def'],
  ['Quiet', 'Quieto', 'Quieta', 'spa', 'spe'],
  ['Bashful', 'Acanhado', 'Acanhada', 'spa', 'spa'],
  ['Rash', 'Impulsivo', 'Impulsiva', 'spa', 'spd'],
  ['Calm', 'Calmo', 'Calma', 'spd', 'atk'],
  ['Gentle', 'Gentil', 'Gentil', 'spd', 'def'],
  ['Sassy', 'Atrevido', 'Atrevida', 'spd', 'spe'],
  ['Careful', 'Cuidadoso', 'Cuidadosa', 'spd', 'spa'],
  ['Quirky', 'Excêntrico', 'Excêntrica', 'spd', 'spd'],
];

export const NATURES: readonly Nature[] = TABLE.map(([name, male, female, up, down]) => {
  const nature: Nature = { id: name.toLowerCase(), name, pt: { male, female } };
  if (up === down) return nature;
  return { ...nature, likes: STAT_FLAVOR[up], dislikes: STAT_FLAVOR[down] };
});

const BY_ID = new Map(NATURES.map((n) => [n.id, n]));

export const natureById = (id: string | undefined): Nature | undefined =>
  id === undefined ? undefined : BY_ID.get(id);

export const isNatureId = (v: unknown): v is string => typeof v === 'string' && BY_ID.has(v);

/** The nature for a seed: each nature equally likely, the same seed always the same one. */
export function rollNature(seed: string): string {
  const rng = mulberry32(hashString(`${seed}:nature`));
  return NATURES[Math.floor(rng() * NATURES.length)]!.id;
}

/** The Portuguese name agreeing with the Pokémon's gender (masculine when it has none). */
export const natureLabel = (nature: Nature, gender: Gender | undefined): string =>
  nature.pt[gender ?? 'male'];

/** "Gosta de picante · Não gosta de seco", or that it has no preference. */
export function tastesLabel(nature: Nature): string {
  if (!nature.likes || !nature.dislikes) return 'Sem preferência de sabor';
  return `Gosta de ${FLAVOR_LABELS[nature.likes]} · Não gosta de ${FLAVOR_LABELS[nature.dislikes]}`;
}
