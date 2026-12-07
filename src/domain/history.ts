import { formatDateKey, toDateKey } from '@/lib/date';
import type { HistoryEntry } from './models';

/** Whole days since the epoch for a YYYY-MM-DD key (timezone-free). */
export function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Inverse of dayNumber. */
export function fromDayNumber(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Days the app wasn't opened at all: from the first day in the history up to the day
 * before `todayKey`, the ones with no draw. Oldest first.
 */
export function missingDays(history: readonly HistoryEntry[], todayKey: string): string[] {
  const days = new Set<number>();
  let first = Infinity;
  for (const e of history) {
    const d = dayNumber(e.dateKey);
    days.add(d);
    first = Math.min(first, d);
  }
  const missing: string[] = [];
  for (let d = first; d < dayNumber(todayKey); d++) {
    if (!days.has(d)) missing.push(fromDayNumber(d));
  }
  return missing;
}

/**
 * Whether the user met this Pokémon on its own day. Entries saved before the "late"
 * flag existed fall back to comparing the reveal date with the draw date.
 */
export function seenOnTime(entry: HistoryEntry): boolean {
  if (!entry.revealedAt) return false;
  if (entry.late !== undefined) return !entry.late;
  return toDateKey(new Date(entry.revealedAt)) === entry.dateKey;
}

export interface HistoryMonth {
  /** YYYY-MM */
  key: string;
  /** "Dezembro de 2026" */
  label: string;
  entries: HistoryEntry[];
}

/**
 * Past and present draws grouped by month, newest first. Today's draw is left out
 * while it is still hidden (the page shows it as a separate "reveal" card instead).
 */
export function historyByMonth(history: readonly HistoryEntry[], todayKey: string): HistoryMonth[] {
  const visible = history
    .filter((e) => e.dateKey <= todayKey && !(e.dateKey === todayKey && !e.revealedAt))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const months: HistoryMonth[] = [];
  for (const entry of visible) {
    const key = entry.dateKey.slice(0, 7);
    let month = months.at(-1);
    if (month?.key !== key) {
      month = {
        key,
        label: formatDateKey(`${key}-01`, { month: 'long', year: 'numeric' }),
        entries: [],
      };
      months.push(month);
    }
    month.entries.push(entry);
  }
  return months;
}

/** "Hoje", "Ontem" or null for older days. */
export function relativeDay(dateKey: string, todayKey: string): 'Hoje' | 'Ontem' | null {
  const diff = dayNumber(todayKey) - dayNumber(dateKey);
  return diff === 0 ? 'Hoje' : diff === 1 ? 'Ontem' : null;
}

export interface Streaks {
  /** Consecutive days revealed up to today (or yesterday, if today is still hidden). */
  current: number;
  longest: number;
  /** Days whose Pokémon was revealed on time (the ones that went into the Pokédex). */
  total: number;
}

/** Only on-time reveals count, so peeking at missed days later doesn't rebuild a streak. */
export function historyStreaks(history: readonly HistoryEntry[], todayKey: string): Streaks {
  const onTime = new Set<number>();
  let total = 0;
  for (const e of history) {
    if (e.dateKey > todayKey || !seenOnTime(e)) continue;
    total++;
    onTime.add(dayNumber(e.dateKey));
  }

  const today = dayNumber(todayKey);
  let day = onTime.has(today) ? today : today - 1;
  let current = 0;
  while (onTime.has(day)) {
    current++;
    day--;
  }

  let longest = 0;
  let run = 0;
  let previous = Number.NaN;
  for (const d of [...onTime].sort((a, b) => a - b)) {
    run = d === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = d;
  }
  return { current, longest, total };
}
