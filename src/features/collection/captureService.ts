import { captureOutcome, type CaptureOutcome } from '@/domain/capture';
import { getIndexEntry } from '@/domain/speciesIndex';
import type { AppStorage } from '@/services/storage/storage';

/**
 * Captures a discovered Pokémon: saves its gender and, the first time, rolls the item
 * that comes with it. The collection row is written first: if the second write fails,
 * capturing again rolls the same (deterministic) item, so nothing is lost or doubled.
 */
export async function capturePokemon(
  storage: AppStorage,
  pokemonId: number,
): Promise<CaptureOutcome> {
  const [userId, history, collection] = await Promise.all([
    storage.getUserId(),
    storage.getHistory(),
    storage.getCollection(),
  ]);
  const entry = collection[pokemonId];
  const species = getIndexEntry(pokemonId);
  if (!entry || !species) throw new Error(`capturePokemon: ${pokemonId} is not in the Pokédex`);

  const outcome = captureOutcome(userId, entry, history, species);
  await storage.saveCollectionEntry(outcome.entry);
  if (outcome.day) await storage.saveHistoryEntry(outcome.day);
  return outcome;
}
