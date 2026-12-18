import { evolutionContext } from '@/domain/companion';
import { evolveOutcome, type EvolveOutcome } from '@/domain/evolve';
import { awayIds } from '@/domain/missions';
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
  const [userId, history, collection, companion, evolutions, purchases, missions, gifts] =
    await Promise.all([
      storage.getUserId(),
      storage.getHistory(),
      storage.getCollection(),
      storage.getCompanion(),
      storage.getEvolutions(),
      storage.getPurchases(),
      storage.getMissions(),
      storage.getGifts(),
    ]);
  const entry = collection[pokemonId];
  if (!entry) throw new Error(`evolvePokemon: ${pokemonId} is not in the Pokédex`);
  if (awayIds(missions).has(pokemonId)) {
    throw new Error(`evolvePokemon: ${pokemonId} is away on a mission`);
  }

  const ctx = evolutionContext(
    entry,
    history,
    collection,
    getIndexEntry,
    hour,
    evolutions,
    purchases,
    missions,
    gifts,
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
