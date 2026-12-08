import { hashString, mulberry32 } from '@/lib/random';
import type { Gender } from './models';

/**
 * Gender of a captured Pokémon, from the species' official ratio (`genderRate`: chance
 * of being female in eighths, -1 genderless). Deterministic: the same seed always gives
 * the same gender, so reloading or restoring a backup can't reroll it.
 */
export function rollGender(genderRate: number, seed: string): Gender | undefined {
  if (genderRate < 0) return undefined;
  if (genderRate === 0) return 'male';
  if (genderRate >= 8) return 'female';
  const rng = mulberry32(hashString(`${seed}:gender`));
  return rng() < genderRate / 8 ? 'female' : 'male';
}

/** Seed for the Pokémon met on `dateKey` (each capture day gives its own roll). */
export const captureSeed = (userId: string, dateKey: string, pokemonId: number) =>
  `${userId}:${dateKey}:${pokemonId}`;
