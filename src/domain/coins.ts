import { seenOnTime } from './history';
import type { HistoryEntry, Purchase } from './models';

/**
 * Coins are never stored: like the bag, they are computed from what happened. Each day
 * whose Pokémon was revealed on its own day gives one coin (late reveals from the History
 * give nothing), and each purchase takes its price. Days revealed before coins existed
 * count too.
 */
export const COINS_PER_DAY = 1;

/** Coins earned up to and including `untilKey` (all of them when absent). */
export function coinsEarned(history: readonly HistoryEntry[], untilKey?: string): number {
  let days = 0;
  for (const h of history) {
    if (seenOnTime(h) && (untilKey === undefined || h.dateKey <= untilKey)) days++;
  }
  return days * COINS_PER_DAY;
}

export function coinsSpent(purchases: readonly Purchase[]): number {
  return purchases.reduce((sum, p) => sum + p.price, 0);
}

export function coinBalance(
  history: readonly HistoryEntry[],
  purchases: readonly Purchase[],
): number {
  return coinsEarned(history) - coinsSpent(purchases);
}

/** Purchases in the order they were made: by day, then by time. */
export function sortPurchases(purchases: readonly Purchase[]): Purchase[] {
  return [...purchases].sort(
    (a, b) => a.dateKey.localeCompare(b.dateKey) || a.at.localeCompare(b.at),
  );
}
