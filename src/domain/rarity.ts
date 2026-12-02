import type { SpeciesIndexEntry } from './models';

type RarityInput = Pick<SpeciesIndexEntry, 'captureRate' | 'legendary' | 'mythical'>;

/** Legendaries and mythicals are already hard to catch; this makes them rarer still as daily picks. */
export const SPECIAL_WEIGHT_MULTIPLIER = 0.25;

/** Daily selection weight: proportional to the in-game capture rate (3–255). */
export function selectionWeight(entry: RarityInput): number {
  const base = Math.max(0, entry.captureRate);
  return entry.legendary || entry.mythical ? base * SPECIAL_WEIGHT_MULTIPLIER : base;
}

export type RarityTier = 'common' | 'uncommon' | 'rare' | 'very-rare' | 'legendary' | 'mythical';

export function rarityTier(entry: RarityInput): RarityTier {
  if (entry.mythical) return 'mythical';
  if (entry.legendary) return 'legendary';
  if (entry.captureRate >= 190) return 'common';
  if (entry.captureRate >= 100) return 'uncommon';
  if (entry.captureRate >= 45) return 'rare';
  return 'very-rare';
}
