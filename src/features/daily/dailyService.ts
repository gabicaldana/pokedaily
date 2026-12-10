import type { HistoryEntry, SpeciesIndexEntry } from '@/domain/models';
import { missingDays, seenOnTime } from '@/domain/history';
import { creditBondDay } from '@/features/companion/companionService';
import type { AppStorage } from '@/services/storage/storage';
import { selectDailyPokemon } from './selectDailyPokemon';

/**
 * Returns the history entry for `dateKey`, drawing and persisting it on first access.
 * Once saved, the entry never changes — even if the species index is updated later.
 */
export async function ensureDailyEntry(
  storage: AppStorage,
  dateKey: string,
  index: readonly SpeciesIndexEntry[],
): Promise<HistoryEntry> {
  const history = await storage.getHistory();
  const existing = history.find((e) => e.dateKey === dateKey);
  if (existing) return existing;

  const userId = await storage.getUserId();
  // Exclude Pokémon already met on earlier days. Missed days (never revealed, or only
  // peeked at later) go back into the pool. Only *earlier* days count, so the result
  // doesn't depend on future/dev-only entries.
  const excludeIds = new Set(
    history.filter((e) => e.dateKey < dateKey && seenOnTime(e)).map((e) => e.pokemonId),
  );
  const pokemonId = selectDailyPokemon({ userId, dateKey, index, excludeIds });

  const entry: HistoryEntry = { dateKey, pokemonId, revealedAt: null };
  await storage.saveHistoryEntry(entry);

  const collection = await storage.getCollection();
  if (!collection[pokemonId]) {
    await storage.saveCollectionEntry({
      pokemonId,
      discoveredAt: new Date().toISOString(),
      captured: false,
      favorite: false,
    });
  }
  return entry;
}

/**
 * Gives the days the app wasn't opened (between the first day and yesterday) their draw,
 * still hidden, so the History can show them as "???" and peek at them later. Each pick
 * is the same one that day would have had: same seed, and the Pokémon met on time before
 * it excluded. No Pokédex rows are added: missed days never go into the Pokédex.
 */
export async function fillMissedDays(
  storage: AppStorage,
  todayKey: string,
  index: readonly SpeciesIndexEntry[],
): Promise<number> {
  const history = await storage.getHistory();
  const days = missingDays(history, todayKey);
  if (days.length === 0) return 0;

  const userId = await storage.getUserId();
  const onTime = history.filter(seenOnTime);
  const entries: HistoryEntry[] = days.map((dateKey) => ({
    dateKey,
    pokemonId: selectDailyPokemon({
      userId,
      dateKey,
      index,
      excludeIds: new Set(onTime.filter((e) => e.dateKey < dateKey).map((e) => e.pokemonId)),
    }),
    revealedAt: null,
  }));
  await storage.addHistoryEntries(entries);
  return entries.length;
}

/**
 * Reveals a draw. `late`: a past day opened from the History (see HistoryEntry.late).
 * Revealing on time gives the companion its bond day.
 */
export async function markRevealed(
  storage: AppStorage,
  entry: HistoryEntry,
  late = false,
): Promise<HistoryEntry> {
  if (entry.revealedAt) return entry;
  const updated: HistoryEntry = { ...entry, revealedAt: new Date().toISOString(), late };
  await storage.saveHistoryEntry(updated);
  if (!late) await creditBondDay(storage, updated.dateKey);
  return updated;
}
