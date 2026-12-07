import { describe, expect, it } from 'vitest';
import {
  dayNumber,
  fromDayNumber,
  historyByMonth,
  historyStreaks,
  missingDays,
  relativeDay,
  seenOnTime,
} from './history';
import type { HistoryEntry } from './models';

/** Entry revealed at noon local time on `revealedOn` (default: its own day). */
const entry = (dateKey: string, revealedOn: string | null = dateKey, id = 1): HistoryEntry => ({
  dateKey,
  pokemonId: id,
  revealedAt: revealedOn ? new Date(`${revealedOn}T12:00:00`).toISOString() : null,
});

describe('dayNumber', () => {
  it('counts calendar days across months and leap years', () => {
    expect(dayNumber('2024-03-01') - dayNumber('2024-02-28')).toBe(2);
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1);
  });
});

describe('relativeDay', () => {
  it('labels today and yesterday only', () => {
    expect(relativeDay('2026-12-04', '2026-12-04')).toBe('Hoje');
    expect(relativeDay('2026-11-30', '2026-12-01')).toBe('Ontem');
    expect(relativeDay('2026-11-29', '2026-12-01')).toBeNull();
  });
});

describe('historyByMonth', () => {
  it('groups newest first and hides today while unrevealed', () => {
    const months = historyByMonth(
      [
        entry('2026-11-30'),
        entry('2026-12-04', null),
        entry('2026-12-02'),
        entry('2026-12-03', null),
        entry('2026-10-31'),
      ],
      '2026-12-04',
    );
    expect(months.map((m) => m.key)).toEqual(['2026-12', '2026-11', '2026-10']);
    expect(months[0]?.label).toBe('Dezembro de 2026');
    // Past days that were never revealed are still listed (they can be revealed later).
    expect(months[0]?.entries.map((e) => e.dateKey)).toEqual(['2026-12-03', '2026-12-02']);
  });

  it('shows today once revealed and ignores future (dev) entries', () => {
    const months = historyByMonth([entry('2026-12-04'), entry('2026-12-09')], '2026-12-04');
    expect(months[0]?.entries.map((e) => e.dateKey)).toEqual(['2026-12-04']);
  });
});

describe('historyStreaks', () => {
  it('counts the current streak up to today', () => {
    const h = [entry('2026-12-02'), entry('2026-12-03'), entry('2026-12-04')];
    expect(historyStreaks(h, '2026-12-04')).toEqual({ current: 3, longest: 3, total: 3 });
  });

  it('keeps the streak alive while today is still hidden', () => {
    const h = [entry('2026-12-02'), entry('2026-12-03'), entry('2026-12-04', null)];
    expect(historyStreaks(h, '2026-12-04').current).toBe(2);
  });

  it('breaks on a missed day and remembers the longest run', () => {
    const h = [
      entry('2026-11-20'),
      entry('2026-11-21'),
      entry('2026-11-22'),
      entry('2026-12-01'),
      entry('2026-12-02'),
    ];
    expect(historyStreaks(h, '2026-12-04')).toEqual({ current: 0, longest: 3, total: 5 });
  });

  it('does not count days only peeked at later', () => {
    const h = [
      entry('2026-12-02'),
      { ...entry('2026-12-03', '2026-12-04'), late: true },
      entry('2026-12-04'),
    ];
    expect(historyStreaks(h, '2026-12-04')).toEqual({ current: 1, longest: 1, total: 2 });
  });
});

describe('seenOnTime', () => {
  it('follows the late flag', () => {
    expect(seenOnTime({ ...entry('2026-12-03', '2026-12-04'), late: false })).toBe(true);
    expect(seenOnTime({ ...entry('2026-12-03'), late: true })).toBe(false);
    expect(seenOnTime(entry('2026-12-03', null))).toBe(false);
  });

  it('falls back to the reveal date for entries saved before the flag', () => {
    expect(seenOnTime(entry('2026-12-03'))).toBe(true);
    expect(seenOnTime(entry('2026-12-03', '2026-12-05'))).toBe(false);
  });
});

describe('missingDays', () => {
  it('lists the gaps between the first day and yesterday', () => {
    const history = [entry('2026-11-29'), entry('2026-12-02'), entry('2026-12-03', null)];
    expect(missingDays(history, '2026-12-05')).toEqual(['2026-11-30', '2026-12-01', '2026-12-04']);
  });

  it('never includes today, nor anything before the first day', () => {
    expect(missingDays([entry('2026-12-04')], '2026-12-05')).toEqual([]);
    expect(missingDays([], '2026-12-05')).toEqual([]);
    expect(missingDays([entry('2026-12-31')], '2027-01-02')).toEqual(['2027-01-01']);
  });

  it('round-trips day numbers', () => {
    expect(fromDayNumber(dayNumber('2028-02-29'))).toBe('2028-02-29');
  });
});
