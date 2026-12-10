import { captureSeed, rollGender } from './gender';
import { seenOnTime } from './history';
import { rollItemDrop } from './items';
import type { CollectionEntry, Gender, HistoryEntry, SpeciesIndexEntry } from './models';

export interface CaptureOutcome {
  /** The collection row, now captured (with its gender). */
  entry: CollectionEntry;
  /** The day it was met, with the item roll recorded; absent when nothing changes there. */
  day?: HistoryEntry;
  /** Item received with this capture (null when none came, or it was already rolled). */
  item: string | null;
  gender?: Gender;
}

/**
 * What capturing `entry` does. The gender and the item come from the last day the
 * Pokémon was met on time (each new encounter is a new individual), both decided once:
 * releasing and capturing again keeps the gender and brings no new item.
 */
export function captureOutcome(
  userId: string,
  entry: CollectionEntry,
  history: readonly HistoryEntry[],
  species: Pick<SpeciesIndexEntry, 'genderRate' | 'types'>,
): CaptureOutcome {
  const met = history
    .filter((h) => h.pokemonId === entry.pokemonId && seenOnTime(h))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];

  const gender =
    entry.gender ??
    rollGender(
      species.genderRate,
      captureSeed(userId, met?.dateKey ?? entry.discoveredAt.slice(0, 10), entry.pokemonId),
    );
  const captured: CollectionEntry = { ...entry, captured: true };
  if (gender) captured.gender = gender;

  if (!met || met.item !== undefined) return { entry: captured, item: null, gender };
  const item = rollItemDrop(userId, met.dateKey, species.types);
  return { entry: captured, day: { ...met, item }, item, gender };
}
