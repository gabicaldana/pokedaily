import { extrasSpent } from './extraDraws';
import { seenOnTime } from './history';
import { giftCoins } from './gifts';
import { missionCoins } from './missions';
import type { Gift, HistoryEntry, Mission, Purchase } from './models';

/**
 * Coins are never stored: like the bag, they are computed from what happened. Each day
 * whose Pokémon was revealed on its own day gives one coin (late reveals from the History
 * give nothing), missions bring 1 to 3 once received (domain/missions), gift codes bring
 * what they give (domain/gifts), and each purchase
 * and extra reveal (domain/extraDraws) takes its price. Extra reveals give no coin. Days
 * revealed before coins existed count too.
 */
export const COINS_PER_DAY = 1;

/** Coins earned up to and including `untilKey` (all of them when absent). */
export function coinsEarned(history: readonly HistoryEntry[], untilKey?: string): number {
  let days = 0;
  for (const h of history) {
    if (h.extra === undefined && seenOnTime(h) && (untilKey === undefined || h.dateKey <= untilKey))
      days++;
  }
  return days * COINS_PER_DAY;
}

export function coinsSpent(purchases: readonly Purchase[]): number {
  return purchases.reduce((sum, p) => sum + p.price, 0);
}

export function coinBalance(
  history: readonly HistoryEntry[],
  purchases: readonly Purchase[],
  missions: readonly Mission[] = [],
  gifts: readonly Gift[] = [],
): number {
  return (
    coinsEarned(history) +
    missionCoins(missions) +
    giftCoins(gifts) -
    coinsSpent(purchases) -
    extrasSpent(history)
  );
}

/** Purchases in the order they were made: by day, then by time. */
export function sortPurchases(purchases: readonly Purchase[]): Purchase[] {
  return [...purchases].sort(
    (a, b) => a.dateKey.localeCompare(b.dateKey) || a.at.localeCompare(b.at),
  );
}
