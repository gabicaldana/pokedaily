import { drawKey } from './extraDraws';
import { captureSeed, rollGender } from './gender';
import { seenOnTime } from './history';
import { rollItemDrop } from './items';
import { missionSeed } from './missions';
import { rollNature } from './natures';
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

/** The last day this Pokémon was met on time (each new encounter is a new individual). */
const lastMet = (pokemonId: number, history: readonly HistoryEntry[]) =>
  history
    .filter((h) => h.pokemonId === pokemonId && seenOnTime(h))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || (b.extra ?? 0) - (a.extra ?? 0))[0];

/**
 * Gender of `entry`: the saved one or, if none yet, the roll for the last day it was met.
 * Deterministic, so captures from before genders existed get the same one a capture would.
 */
export function genderFor(
  userId: string,
  entry: CollectionEntry,
  history: readonly HistoryEntry[],
  species: Pick<SpeciesIndexEntry, 'genderRate'>,
): Gender | undefined {
  if (entry.gender) return entry.gender;
  const met = lastMet(entry.pokemonId, history);
  const dateKey = met?.dateKey ?? entry.discoveredAt.slice(0, 10);
  return rollGender(species.genderRate, captureSeed(userId, dateKey, entry.pokemonId));
}

/**
 * Nature of `entry`: the saved one or, if none yet, the roll a capture would have made,
 * with the seed of where it came from (a gift, a mission, an evolution or the last day it
 * was met). Deterministic, so Pokémon captured before natures existed get the same one
 * on every device.
 */
export function natureFor(
  userId: string,
  entry: CollectionEntry,
  history: readonly HistoryEntry[],
): string {
  if (entry.nature) return entry.nature;
  if (entry.gift) return rollNature(`${userId}:gift:${entry.gift}`);
  if (entry.metOnMission) return rollNature(missionSeed(userId, entry.metOnMission));
  if (entry.evolvedFrom) {
    return rollNature(captureSeed(userId, entry.evolvedFrom.dateKey, entry.pokemonId));
  }
  const met = lastMet(entry.pokemonId, history);
  const dateKey = met?.dateKey ?? entry.discoveredAt.slice(0, 10);
  return rollNature(captureSeed(userId, dateKey, entry.pokemonId));
}

/**
 * Captured Pokémon missing a gender or a nature (captured before they existed), with
 * them filled in. Genderless species get no gender.
 */
export function missingTraits(
  userId: string,
  collection: Readonly<Record<number, CollectionEntry>>,
  history: readonly HistoryEntry[],
  lookup: (id: number) => Pick<SpeciesIndexEntry, 'genderRate'> | undefined,
): CollectionEntry[] {
  const filled: CollectionEntry[] = [];
  for (const entry of Object.values(collection)) {
    if (!entry.captured) continue;
    const species = lookup(entry.pokemonId);
    const gender = entry.gender ?? (species && genderFor(userId, entry, history, species));
    const nature = natureFor(userId, entry, history);
    if (gender === entry.gender && nature === entry.nature) continue;
    filled.push({ ...entry, ...(gender ? { gender } : {}), nature });
  }
  return filled;
}

/**
 * What capturing `entry` does. The gender, the nature and the item come from the last day
 * the Pokémon was met on time, all decided once: releasing and capturing again keeps the
 * gender and the nature and brings no new item.
 */
export function captureOutcome(
  userId: string,
  entry: CollectionEntry,
  history: readonly HistoryEntry[],
  species: Pick<SpeciesIndexEntry, 'genderRate' | 'types'>,
): CaptureOutcome {
  const met = lastMet(entry.pokemonId, history);
  const gender = genderFor(userId, entry, history, species);
  const captured: CollectionEntry = {
    ...entry,
    captured: true,
    nature: natureFor(userId, entry, history),
  };
  if (gender) captured.gender = gender;

  if (!met || met.item !== undefined) return { entry: captured, item: null, gender };
  const item = rollItemDrop(userId, drawKey(met), species.types);
  return { entry: captured, day: { ...met, item }, item, gender };
}
