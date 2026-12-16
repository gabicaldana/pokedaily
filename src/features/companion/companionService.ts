import { bondDayFor, type BondDay } from '@/domain/companion';
import { dayEntry } from '@/domain/extraDraws';
import { awayIds } from '@/domain/missions';
import type { AppStorage } from '@/services/storage/storage';

/**
 * Gives the companion the bond day of `dateKey`, if it is due (see bondDayFor). The
 * day is marked as counted before the counter goes up: if the second write fails, the
 * day is lost, never counted twice.
 */
export async function creditBondDay(storage: AppStorage, dateKey: string): Promise<BondDay | null> {
  const [state, collection, history] = await Promise.all([
    storage.getCompanion(),
    storage.getCollection(),
    storage.getHistory(),
  ]);
  // Only the day's own draw gives the bond day: extra reveals don't.
  const bond = bondDayFor(state, collection, dayEntry(history, dateKey), dateKey);
  if (!bond) return null;
  await storage.saveCompanion(bond.state);
  await storage.saveCollectionEntry(bond.entry);
  return bond;
}

/**
 * Makes a captured Pokémon the companion (null: no companion). If today's Pokémon was
 * already revealed and the day hasn't counted for anyone, it counts for the new one.
 * A Pokémon away on a mission can't be chosen.
 */
export async function chooseCompanion(
  storage: AppStorage,
  pokemonId: number | null,
  todayKey: string,
): Promise<void> {
  const [state, collection, missions] = await Promise.all([
    storage.getCompanion(),
    storage.getCollection(),
    storage.getMissions(),
  ]);
  if (pokemonId !== null && !collection[pokemonId]?.captured) {
    throw new Error(`chooseCompanion: ${pokemonId} is not captured`);
  }
  if (pokemonId !== null && awayIds(missions).has(pokemonId)) {
    throw new Error(`chooseCompanion: ${pokemonId} is away on a mission`);
  }
  await storage.saveCompanion({ ...state, pokemonId });
  if (pokemonId !== null) await creditBondDay(storage, todayKey);
}

/** Releasing the companion ends the bond (its bond days stay with it). */
export async function releaseCompanion(storage: AppStorage, pokemonId: number): Promise<void> {
  const state = await storage.getCompanion();
  if (state.pokemonId === pokemonId) await storage.saveCompanion({ ...state, pokemonId: null });
}
