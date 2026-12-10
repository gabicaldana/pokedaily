import type { EvolutionEvent, HistoryEntry } from './models';

/**
 * The bag is never stored: it is the items that came with captures minus the ones
 * spent on evolutions. Nothing can be gained twice or lost halfway through a write,
 * and a backup restores it for free.
 */
export function bagFrom(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[] = [],
): Record<string, number> {
  const bag: Record<string, number> = {};
  for (const h of history) if (h.item) bag[h.item] = (bag[h.item] ?? 0) + 1;
  for (const e of evolutions) {
    if (!e.item) continue;
    const left = (bag[e.item] ?? 0) - 1;
    if (left > 0) bag[e.item] = left;
    else delete bag[e.item];
  }
  return bag;
}
