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

/** Newest day first; within a day, the newest extra first and the day's own draw last. */
export function compareEntriesDesc(a: HistoryEntry, b: HistoryEntry): number {
  return b.dateKey.localeCompare(a.dateKey) || (b.extra ?? 0) - (a.extra ?? 0);
}

export interface HistoryMonth {
  /** YYYY-MM */
  key: string;
  /** "Dezembro de 2026" */
  label: string;
  /** Newest first; a day's extras come right after its own draw, in buying order. */
  entries: HistoryEntry[];
  /** Days in the month (extra reveals don't add days). */
  days: number;
}

/**
 * Past and present draws grouped by month, newest first. Today's draw is left out
 * while it is still hidden (the page shows it as a separate "reveal" card instead).
 */
export function historyByMonth(history: readonly HistoryEntry[], todayKey: string): HistoryMonth[] {
  const visible = history
    .filter((e) => e.dateKey <= todayKey && !(e.dateKey === todayKey && !e.revealedAt))
    .sort(
      (a, b) =>
        b.dateKey.localeCompare(a.dateKey) ||
        // Within a day: its own draw, then the extras in the order they were bought.
        (a.extra ?? 0) - (b.extra ?? 0),
    );

  const months: HistoryMonth[] = [];
  for (const entry of visible) {
    const key = entry.dateKey.slice(0, 7);
    let month = months.at(-1);
    if (month?.key !== key) {
      month = {
        key,
        label: formatDateKey(`${key}-01`, { month: 'long', year: 'numeric' }),
        entries: [],
        days: 0,
      };
      months.push(month);
    }
    if (month.entries.at(-1)?.dateKey !== entry.dateKey) month.days++;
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
  /** Days whose Pokémon was revealed on time (extra reveals don't add days). */
  total: number;
}

/** Only on-time reveals count, so peeking at missed days later doesn't rebuild a streak. */
export function historyStreaks(history: readonly HistoryEntry[], todayKey: string): Streaks {
  const onTime = new Set<number>();
  for (const e of history) {
    if (e.dateKey > todayKey || !seenOnTime(e)) continue;
    onTime.add(dayNumber(e.dateKey));
  }
  const total = onTime.size;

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
