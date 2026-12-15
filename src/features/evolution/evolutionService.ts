import { evolutionContext } from '@/domain/companion';
import { evolveOutcome, type EvolveOutcome } from '@/domain/evolve';
import { getIndexEntry } from '@/domain/speciesIndex';
import type { AppStorage } from '@/services/storage/storage';

/**
 * Evolves a captured Pokémon into `to` (see evolveOutcome), checking the requirements
 * against what is stored right now and the device's `hour`. Everything is written in one
 * transaction, so a failed write leaves nothing half done.
 */
export async function evolvePokemon(
  storage: AppStorage,
  pokemonId: number,
  to: number,
  dateKey: string,
  hour: number,
): Promise<EvolveOutcome> {
  const [userId, history, collection, companion, evolutions, purchases] = await Promise.all([
    storage.getUserId(),
    storage.getHistory(),
    storage.getCollection(),
    storage.getCompanion(),
    storage.getEvolutions(),
    storage.getPurchases(),
  ]);
  const entry = collection[pokemonId];
  if (!entry) throw new Error(`evolvePokemon: ${pokemonId} is not in the Pokédex`);

  const ctx = evolutionContext(
    entry,
    history,
    collection,
    getIndexEntry,
    hour,
    evolutions,
    purchases,
  );
  const outcome = evolveOutcome({
    userId,
    entry,
    to,
    dateKey,
    ctx,
    collection,
    companion,
    lookup: getIndexEntry,
  });
  await storage.saveEvolution(outcome);
  return outcome;
}
