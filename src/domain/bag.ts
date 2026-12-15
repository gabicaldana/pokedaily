import type { EvolutionEvent, HistoryEntry, Purchase } from './models';

/**
 * The bag is never stored: it is the items that came with captures, plus the ones bought
 * in the shop, minus the ones spent on evolutions. Nothing can be gained twice or lost
 * halfway through a write, and a backup restores it for free.
 */
export function bagFrom(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[] = [],
  purchases: readonly Purchase[] = [],
): Record<string, number> {
  const bag: Record<string, number> = {};
  for (const h of history) if (h.item) bag[h.item] = (bag[h.item] ?? 0) + 1;
  for (const p of purchases) bag[p.item] = (bag[p.item] ?? 0) + 1;
  for (const e of evolutions) {
    if (!e.item) continue;
    const left = (bag[e.item] ?? 0) - 1;
    if (left > 0) bag[e.item] = left;
    else delete bag[e.item];
  }
  return bag;
}
