import { captureOutcome, missingTraits, type CaptureOutcome } from '@/domain/capture';
import { recaptureBlock } from '@/domain/evolve';
import { getIndexEntry } from '@/domain/speciesIndex';
import type { AppStorage } from '@/services/storage/storage';

/**
 * Captures a discovered Pokémon: saves its gender and nature and, the first time, rolls the item
 * that comes with it. The collection row is written first: if the second write fails,
 * capturing again rolls the same (deterministic) item, so nothing is lost or doubled.
 * A species the user evolved can only be captured again after meeting a new one.
 */
export async function capturePokemon(
  storage: AppStorage,
  pokemonId: number,
): Promise<CaptureOutcome> {
  const [userId, history, collection, evolutions] = await Promise.all([
    storage.getUserId(),
    storage.getHistory(),
    storage.getCollection(),
    storage.getEvolutions(),
  ]);
  const entry = collection[pokemonId];
  const species = getIndexEntry(pokemonId);
  if (!entry || !species) throw new Error(`capturePokemon: ${pokemonId} is not in the Pokédex`);
  if (!entry.captured && recaptureBlock(pokemonId, history, evolutions)) {
    throw new Error(`capturePokemon: ${pokemonId} was evolved and not met again`);
  }

  const outcome = captureOutcome(userId, entry, history, species);
  await storage.saveCollectionEntry(outcome.entry);
  if (outcome.day) await storage.saveHistoryEntry(outcome.day);
  return outcome;
}

/**
 * Gives Pokémon captured before genders or natures existed the ones a capture would have
 * rolled (same seed). Only rows that change are written; returns how many.
 */
export async function backfillTraits(storage: AppStorage): Promise<number> {
  const [userId, history, collection] = await Promise.all([
    storage.getUserId(),
    storage.getHistory(),
    storage.getCollection(),
  ]);
  const filled = missingTraits(userId, collection, history, getIndexEntry);
  for (const entry of filled) await storage.saveCollectionEntry(entry);
  return filled.length;
}
