import type { PokemonType } from './models';

/** Illustrated scenes the app can draw behind a Pokémon. */
export type Biome =
  | 'grassland'
  | 'forest'
  | 'mountain'
  | 'cave'
  | 'sea'
  | 'waters-edge'
  | 'urban'
  | 'rough-terrain'
  | 'rare'
  | 'snow'
  | 'volcano'
  | 'night'
  | 'sky';

/** PokéAPI habitats (only defined for generations I–III) map 1:1 to biomes. */
const OFFICIAL_HABITATS: Record<string, Biome> = {
  cave: 'cave',
  forest: 'forest',
  grassland: 'grassland',
  mountain: 'mountain',
  rare: 'rare',
  'rough-terrain': 'rough-terrain',
  sea: 'sea',
  urban: 'urban',
  'waters-edge': 'waters-edge',
};

/**
 * When there is no official habitat, the scene is inferred from the types.
 * Types are checked in this priority order (most "environmental" first), so a
 * Water/Flying Pokémon gets the sea and a Normal/Flying one gets the sky.
 */
const TYPE_PRIORITY: readonly [PokemonType, Biome][] = [
  ['ice', 'snow'],
  ['fire', 'volcano'],
  ['water', 'sea'],
  ['ghost', 'night'],
  ['grass', 'forest'],
  ['bug', 'forest'],
  ['rock', 'mountain'],
  ['ground', 'rough-terrain'],
  ['steel', 'urban'],
  ['dragon', 'mountain'],
  ['dark', 'night'],
  ['flying', 'sky'],
  ['electric', 'urban'],
  ['poison', 'cave'],
  ['psychic', 'rare'],
  ['fairy', 'grassland'],
  ['fighting', 'mountain'],
  ['normal', 'grassland'],
];

export interface HabitatInfo {
  biome: Biome;
  /** True when the biome comes from the official PokéAPI habitat. */
  official: boolean;
}

export function resolveHabitat(habitat: string | null, types: readonly PokemonType[]): HabitatInfo {
  const official = habitat ? OFFICIAL_HABITATS[habitat] : undefined;
  if (official) return { biome: official, official: true };
  const match = TYPE_PRIORITY.find(([type]) => types.includes(type));
  return { biome: match?.[1] ?? 'grassland', official: false };
}

/** Region where each generation debuted (official names used in Brazil). */
const REGIONS: Record<number, string> = {
  1: 'Kanto',
  2: 'Johto',
  3: 'Hoenn',
  4: 'Sinnoh',
  5: 'Unova',
  6: 'Kalos',
  7: 'Alola',
  8: 'Galar',
  9: 'Paldea',
};

export const regionOfGeneration = (generation: number): string | null =>
  REGIONS[generation] ?? null;
