import { dayNumber, fromDayNumber, seenOnTime } from './history';
import type { EvolutionEvent, HistoryEntry } from './models';

/**
 * Species left out of the draw of `dateKey`: the ones the user had before that day.
 * Replays, in date order, every Pokémon met on its own day (it joins) and every
 * evolution (the new species joins, the previous one goes back into the draw, so the
 * user can meet another Eevee after evolving theirs). Only earlier days count, so a
 * past day's draw can always be reproduced (see fillMissedDays).
 * An extra reveal of `dateKey` uses excludedForExtra instead.
 */
export function excludedFromDraw(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[],
  dateKey: string,
): Set<number> {
  // Within a day, steps go by time: the day's own draw first (time ''), then extra
  // reveals and evolutions as they happened. Evolutions from before Stage 11.3 have no
  // time: they come right after the day's draw, in the order they were made.
  type Step = { dateKey: string; time: string; order: number; apply: (set: Set<number>) => void };
  const steps: Step[] = [];
  for (const h of history) {
    if (h.dateKey < dateKey && seenOnTime(h))
      steps.push({
        dateKey: h.dateKey,
        time: h.extra === undefined ? '' : (h.revealedAt ?? ''),
        order: 0,
        apply: (s) => s.add(h.pokemonId),
      });
  }
  evolutions.forEach((e, i) => {
    if (e.dateKey < dateKey)
      steps.push({
        dateKey: e.dateKey,
        time: e.at ?? '',
        order: 1 + i,
        apply: (s) => {
          s.delete(e.from);
          s.add(e.to);
        },
      });
  });
  steps.sort(
    (a, b) =>
      a.dateKey.localeCompare(b.dateKey) || a.time.localeCompare(b.time) || a.order - b.order,
  );
  const excluded = new Set<number>();
  for (const step of steps) step.apply(excluded);
  return excluded;
}

/**
 * Species left out of an extra reveal on `dateKey`: everything up to now, that day
 * included (its own draw, earlier extras and its evolutions so far).
 */
export function excludedForExtra(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[],
  dateKey: string,
): Set<number> {
  return excludedFromDraw(history, evolutions, fromDayNumber(dayNumber(dateKey) + 1));
}
