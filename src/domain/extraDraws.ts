import { seenOnTime } from './history';
import type { HistoryEntry } from './models';

/**
 * Extra reveals (Stage 11.3): after revealing the Pokémon of the day, more Pokémon can be
 * met on the same day for coins. Each one is a history entry of that day with `extra`
 * set (1, 2...); the day's own draw has none. The Nth extra of a day costs N × 10 coins,
 * with no limit. Extras go into the Pokédex and can be captured (and bring an item), but
 * give no coin, no bond day and don't change the streak.
 */
export const EXTRA_PRICE_STEP = 10;

/** Price of the `n`th extra reveal of a day (1-based). */
export const extraPrice = (n: number) => n * EXTRA_PRICE_STEP;

export const isExtra = (entry: Pick<HistoryEntry, 'extra'>) => entry.extra !== undefined;

/** Identity of a history entry: its day plus its place among the day's extras. */
export const entryKey = (entry: Pick<HistoryEntry, 'dateKey' | 'extra'>) =>
  entry.extra === undefined ? entry.dateKey : `${entry.dateKey}+${entry.extra}`;

export const sameEntry = (
  a: Pick<HistoryEntry, 'dateKey' | 'extra'>,
  b: Pick<HistoryEntry, 'dateKey' | 'extra'>,
) => a.dateKey === b.dateKey && a.extra === b.extra;

/**
 * What seeds the rolls of one entry (draw, item): the day for the day's own draw, so
 * every existing roll stays as it was, and day plus order for an extra.
 */
export const drawKey = (entry: Pick<HistoryEntry, 'dateKey' | 'extra'>) =>
  entry.extra === undefined ? entry.dateKey : `${entry.dateKey}:extra:${entry.extra}`;

/** The day's own draw (not an extra). */
export function dayEntry(
  history: readonly HistoryEntry[],
  dateKey: string,
): HistoryEntry | undefined {
  return history.find((e) => e.dateKey === dateKey && e.extra === undefined);
}

/** Extras of one day, in the order they were bought. */
export function extrasOn(history: readonly HistoryEntry[], dateKey: string): HistoryEntry[] {
  return history
    .filter((e) => e.dateKey === dateKey && e.extra !== undefined)
    .sort((a, b) => (a.extra ?? 0) - (b.extra ?? 0));
}

/** Coins spent on extra reveals (all of them, or up to and including `untilKey`). */
export function extrasSpent(history: readonly HistoryEntry[], untilKey?: string): number {
  let spent = 0;
  for (const h of history) {
    if (h.extra !== undefined && (untilKey === undefined || h.dateKey <= untilKey)) {
      spent += h.price ?? 0;
    }
  }
  return spent;
}

export interface NextExtra {
  /** Order of the next extra in the day (1-based). */
  n: number;
  price: number;
}

/** The next extra reveal of `dateKey`: its order and price. */
export function nextExtra(history: readonly HistoryEntry[], dateKey: string): NextExtra {
  const n = extrasOn(history, dateKey).reduce((max, e) => Math.max(max, e.extra ?? 0), 0) + 1;
  return { n, price: extraPrice(n) };
}

/** Why an extra can't be bought now: the day's Pokémon isn't revealed yet, or coins. */
export type ExtraBlock = 'not-revealed' | 'coins';

export function extraBlock(
  history: readonly HistoryEntry[],
  dateKey: string,
  balance: number,
): ExtraBlock | null {
  const day = dayEntry(history, dateKey);
  if (!day || !seenOnTime(day)) return 'not-revealed';
  return balance < nextExtra(history, dateKey).price ? 'coins' : null;
}
