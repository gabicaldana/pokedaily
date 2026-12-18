import type { CollectionEntry, HistoryEntry, SpeciesIndexEntry } from '@/domain/models';
import { excludedForExtra, excludedFromDraw } from '@/domain/drawPool';
import { dayEntry, drawKey, extraBlock, nextExtra } from '@/domain/extraDraws';
import { coinBalance } from '@/domain/coins';
import { unusedExtraGifts } from '@/domain/gifts';
import { missingDays } from '@/domain/history';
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
  const existing = dayEntry(history, dateKey);
  if (existing) return existing;

  const [userId, evolutions, missions, gifts] = await Promise.all([
    storage.getUserId(),
    storage.getEvolutions(),
    storage.getMissions(),
    storage.getGifts(),
  ]);
  // Exclude the Pokémon the user had before this day: met on earlier days, or obtained
  // by evolving (whose previous form goes back into the pool). Missed days (never
  // revealed, or only peeked at later) go back too. Only *earlier* days count, so the
  // result doesn't depend on future/dev-only entries.
  const excludeIds = excludedFromDraw(history, evolutions, dateKey, missions, gifts);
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
 * is the same one that day would have had: same seed, and the same Pokémon excluded
 * (see excludedFromDraw). No Pokédex rows are added: missed days never go into the Pokédex.
 */
export async function fillMissedDays(
  storage: AppStorage,
  todayKey: string,
  index: readonly SpeciesIndexEntry[],
): Promise<number> {
  const history = await storage.getHistory();
  const days = missingDays(history, todayKey);
  if (days.length === 0) return 0;

  const [userId, evolutions, missions, gifts] = await Promise.all([
    storage.getUserId(),
    storage.getEvolutions(),
    storage.getMissions(),
    storage.getGifts(),
  ]);
  const entries: HistoryEntry[] = days.map((dateKey) => ({
    dateKey,
    pokemonId: selectDailyPokemon({
      userId,
      dateKey,
      index,
      excludeIds: excludedFromDraw(history, evolutions, dateKey, missions, gifts),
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

/** An extra reveal can't be bought now (see domain/extraDraws extraBlock). */
export class ExtraRevealError extends Error {
  override name = 'ExtraRevealError';
}

/**
 * Buys and reveals one extra Pokémon on `dateKey` (today), at the price of the next extra
 * of the day. Its draw leaves out everything met so far, today included, and is seeded by
 * the day and its order, so it can't repeat the day's own draw. The storage checks the
 * order and the coins in the same transaction that saves it: a second tap throws
 * ExtraRevealConflict instead of buying twice.
 */
export async function buyExtraReveal(
  storage: AppStorage,
  dateKey: string,
  index: readonly SpeciesIndexEntry[],
  now: Date = new Date(),
  { gift = false }: { gift?: boolean } = {},
): Promise<HistoryEntry> {
  const [userId, history, evolutions, purchases, collection, missions, gifts] = await Promise.all([
    storage.getUserId(),
    storage.getHistory(),
    storage.getEvolutions(),
    storage.getPurchases(),
    storage.getCollection(),
    storage.getMissions(),
    storage.getGifts(),
  ]);
  // A gift-paid extra (Stage 11.7) costs no coins: only the day's reveal is needed.
  const balance = gift ? Infinity : coinBalance(history, purchases, missions, gifts);
  const block = extraBlock(history, dateKey, balance);
  if (block === 'not-revealed') {
    throw new ExtraRevealError('Revele primeiro o Pokémon de hoje.');
  }
  if (block === 'coins') throw new ExtraRevealError('Moedas insuficientes para este encontro.');
  const giftCode = gift ? unusedExtraGifts(gifts, history)[0]?.code : undefined;
  if (gift && !giftCode) throw new ExtraRevealError('Esta revelação de presente já foi usada.');

  const { n, price: coins } = nextExtra(history, dateKey);
  const price = giftCode ? 0 : coins;
  const draw = { dateKey, extra: n };
  const pokemonId = selectDailyPokemon({
    userId,
    dateKey,
    index,
    excludeIds: excludedForExtra(history, evolutions, dateKey, missions, gifts),
    seedKey: drawKey(draw),
  });
  const entry: HistoryEntry = {
    dateKey,
    pokemonId,
    revealedAt: now.toISOString(),
    late: false,
    extra: n,
    price,
    ...(giftCode ? { gift: giftCode } : {}),
  };
  const discovered: CollectionEntry | undefined = collection[pokemonId]
    ? undefined
    : {
        pokemonId,
        discoveredAt: now.toISOString(),
        captured: false,
        favorite: false,
      };
  await storage.saveExtraReveal(entry, discovered);
  return entry;
}
