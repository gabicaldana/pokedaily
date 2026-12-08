import { seenOnTime } from './history';
import type { EvolutionEvent, HistoryEntry } from './models';

/**
 * Species left out of the draw of `dateKey`: the ones the user had before that day.
 * Replays, in date order, every Pokémon met on its own day (it joins) and every
 * evolution (the new species joins, the previous one goes back into the draw, so the
 * user can meet another Eevee after evolving theirs). Only earlier days count, so a
 * past day's draw can always be reproduced (see fillMissedDays).
 */
export function excludedFromDraw(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[],
  dateKey: string,
): Set<number> {
  type Step = { dateKey: string; order: number; apply: (set: Set<number>) => void };
  const steps: Step[] = [];
  for (const h of history) {
    if (h.dateKey < dateKey && seenOnTime(h))
      steps.push({ dateKey: h.dateKey, order: 0, apply: (s) => s.add(h.pokemonId) });
  }
  evolutions.forEach((e, i) => {
    if (e.dateKey < dateKey)
      steps.push({
        dateKey: e.dateKey,
        // Same day: the draw comes first, then evolutions in the order they were made.
        order: 1 + i,
        apply: (s) => {
          s.delete(e.from);
          s.add(e.to);
        },
      });
  });
  steps.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.order - b.order);
  const excluded = new Set<number>();
  for (const step of steps) step.apply(excluded);
  return excluded;
}
