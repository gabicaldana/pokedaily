import type { SpeciesIndexEntry } from '@/domain/models';
import { selectionWeight } from '@/domain/rarity';
import { hashString, mulberry32, weightedPick } from '@/lib/random';

export interface DailySelectionInput {
  userId: string;
  dateKey: string;
  index: readonly SpeciesIndexEntry[];
  /** Pokémon already drawn on previous days; they are skipped until the whole dex has been seen. */
  excludeIds?: ReadonlySet<number>;
  /** What seeds the pick, when not the day itself (an extra reveal: see domain/extraDraws). */
  seedKey?: string;
}

/**
 * Deterministic, rarity-weighted daily pick.
 * Same (userId, dateKey, index, excludeIds) → same Pokémon, on any device or browser.
 */
export function selectDailyPokemon({
  userId,
  dateKey,
  index,
  excludeIds = new Set(),
  seedKey = dateKey,
}: DailySelectionInput): number {
  if (index.length === 0) throw new Error('selectDailyPokemon: empty species index');

  const remaining = index.filter((e) => !excludeIds.has(e.id) && selectionWeight(e) > 0);
  const candidates = remaining.length > 0 ? remaining : index; // Full dex seen → new cycle.

  const rng = mulberry32(hashString(`${userId}:${seedKey}`));
  return weightedPick(candidates, selectionWeight, rng).id;
}
