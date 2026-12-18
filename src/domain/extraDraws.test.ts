import { describe, expect, it } from 'vitest';
import { parseBackup, createBackup, type UserData } from './backup';
import { reviewBackup } from './backupReview';
import { captureOutcome } from './capture';
import { coinBalance, coinsEarned } from './coins';
import { bondDayFor } from './companion';
import { excludedForExtra, excludedFromDraw } from './drawPool';
import { recaptureBlock } from './evolve';
import {
  dayEntry,
  drawKey,
  entryKey,
  extraBlock,
  extraPrice,
  extrasOn,
  extrasSpent,
  nextExtra,
} from './extraDraws';
import { historyByMonth, historyStreaks } from './history';
import type { HistoryEntry } from './models';

const met = (dateKey: string, pokemonId: number, extra: Partial<HistoryEntry> = {}) => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T09:00:00.000Z`,
  late: false,
  ...extra,
});

const bought = (dateKey: string, pokemonId: number, n: number, time = `1${n}:00`) =>
  met(dateKey, pokemonId, {
    extra: n,
    price: extraPrice(n),
    revealedAt: `${dateKey}T${time}:00.000Z`,
  });

/** 25 days on time (25 coins), then two extras on the last day (10 + 20). */
const days = Array.from({ length: 25 }, (_, i) =>
  met(`2026-11-${String(i + 1).padStart(2, '0')}`, 100 + i),
);
const history: HistoryEntry[] = [...days, bought('2026-11-25', 7, 1), bought('2026-11-25', 8, 2)];

describe('extra reveals', () => {
  it('cost 10 × their order in the day, with no limit', () => {
    expect([1, 2, 3, 7].map(extraPrice)).toEqual([10, 20, 30, 70]);
    expect(nextExtra(history, '2026-11-25')).toEqual({ n: 3, price: 30 });
    expect(nextExtra(history, '2026-11-24')).toEqual({ n: 1, price: 10 });
  });

  it('are told apart from the day’s own draw', () => {
    expect(dayEntry(history, '2026-11-25')?.pokemonId).toBe(124);
    expect(extrasOn(history, '2026-11-25').map((e) => e.pokemonId)).toEqual([7, 8]);
    expect(entryKey(history[25]!)).toBe('2026-11-25+1');
    expect(entryKey(days[0]!)).toBe('2026-11-01');
    // The day's own rolls keep their old seed.
    expect(drawKey(days[0]!)).toBe('2026-11-01');
    expect(drawKey(history[26]!)).toBe('2026-11-25:extra:2');
  });

  it('give no coin and take their price from the balance', () => {
    expect(coinsEarned(history)).toBe(25);
    expect(extrasSpent(history)).toBe(30);
    expect(coinBalance(history, [])).toBe(-5);
    expect(coinBalance(history.slice(0, 26), [])).toBe(15);
  });

  it('need the day’s Pokémon revealed on time, and the coins', () => {
    const hidden = [
      ...days.slice(0, 24),
      { dateKey: '2026-11-25', pokemonId: 1, revealedAt: null },
    ];
    expect(extraBlock(hidden, '2026-11-25', 99)).toBe('not-revealed');
    expect(extraBlock(days, '2026-11-26', 99)).toBe('not-revealed');
    expect(extraBlock(days, '2026-11-25', 9)).toBe('coins');
    expect(extraBlock(days, '2026-11-25', 10)).toBeNull();
  });

  it('count as days, not entries, in the streak and the month', () => {
    expect(historyStreaks(history, '2026-11-25')).toEqual({ current: 25, longest: 25, total: 25 });
    const [november] = historyByMonth(history, '2026-11-25');
    expect(november!.days).toBe(25);
    expect(november!.entries.slice(0, 3).map((e) => e.pokemonId)).toEqual([124, 7, 8]);
  });

  it('give no bond day: only the day’s own draw does', () => {
    const state = { pokemonId: 1, lastBondDay: '2026-11-24' };
    const collection = {
      1: { pokemonId: 1, discoveredAt: '', captured: true, favorite: false, bondDays: 2 },
    };
    expect(bondDayFor(state, collection, history[25], '2026-11-25')).toBeNull();
    expect(bondDayFor(state, collection, dayEntry(history, '2026-11-25'), '2026-11-25')).not.toBe(
      null,
    );
  });

  it('leave out everything met so far, that day included', () => {
    const excluded = excludedForExtra(history.slice(0, 26), [], '2026-11-25');
    expect(excluded.has(124)).toBe(true);
    expect(excluded.has(7)).toBe(true);
    // The next day's draw leaves out the extras too.
    expect(excludedFromDraw(history, [], '2026-11-26').has(8)).toBe(true);
    // An evolution made today, before the extra, puts the previous species back.
    const evolved = [{ dateKey: '2026-11-25', from: 124, to: 125, at: '2026-11-25T10:00:00Z' }];
    const after = excludedForExtra(history.slice(0, 25), evolved, '2026-11-25');
    expect(after.has(124)).toBe(false);
    expect(after.has(125)).toBe(true);
  });

  it('roll their own item when captured', () => {
    const entry = { pokemonId: 8, discoveredAt: '', captured: false, favorite: false };
    const species = { genderRate: 4, types: ['water'] };
    const outcome = captureOutcome('misty', entry, history, species);
    expect(outcome.day).toMatchObject({ dateKey: '2026-11-25', extra: 2 });
  });

  it('let an evolved species be captured again when met as an extra after evolving', () => {
    const evolution = { dateKey: '2026-11-25', from: 7, to: 8, at: '2026-11-25T10:30:00.000Z' };
    expect(recaptureBlock(7, history, [evolution])).toBeUndefined();
    const later = { ...evolution, at: '2026-11-25T12:00:00.000Z' };
    expect(recaptureBlock(7, history, [later])).toEqual(later);
    // An evolution with no time (before Stage 11.3) needs a later day.
    const old = { dateKey: evolution.dateKey, from: evolution.from, to: evolution.to };
    expect(recaptureBlock(7, history, [old])).toEqual(old);
  });
});

describe('extra reveals in backups', () => {
  const data: UserData = {
    userId: 'misty',
    gifts: [],
    history: history.slice(0, 26),
    collection: {},
    companion: { pokemonId: null, lastBondDay: null },
    evolutions: [],
    purchases: [],
    missions: [],
  };

  it('keep several entries on one day through a copy', () => {
    const copy = parseBackup(JSON.stringify(createBackup(data)));
    expect(copy.history).toHaveLength(26);
    expect(copy.history.at(-1)).toMatchObject({ extra: 1, price: 10, pokemonId: 7 });
    expect(reviewBackup(copy, '2026-11-25').fixes).toEqual([]);
  });

  it('reject an extra without its price', () => {
    const broken = createBackup(data);
    delete (broken.history.at(-1) as HistoryEntry).price;
    expect(() => parseBackup(JSON.stringify(broken))).toThrow(/histórico/);
  });

  it('remove extras without their day revealed, and the ones not paid for', () => {
    const copy: UserData = {
      ...data,
      history: [
        ...days.slice(0, 3),
        bought('2026-11-02', 7, 1),
        bought('2026-11-05', 8, 1),
        { dateKey: '2026-11-04', pokemonId: 9, revealedAt: null },
        bought('2026-11-04', 10, 1),
      ],
    };
    const { data: fixed, fixes } = reviewBackup(copy, '2026-11-25');
    expect(fixes).toEqual([
      { kind: 'extraWithoutDay', dateKey: '2026-11-05', pokemonId: 8 },
      { kind: 'extraWithoutDay', dateKey: '2026-11-04', pokemonId: 10 },
      { kind: 'extraNotAffordable', dateKey: '2026-11-02', pokemonId: 7, price: 10 },
    ]);
    expect(fixed.history.filter((h) => h.extra !== undefined)).toEqual([]);
    expect(reviewBackup(fixed, '2026-11-25').fixes).toEqual([]);
  });

  it('share the coins with the shop, in the order they happened', () => {
    const copy: UserData = {
      ...data,
      history: [...days.slice(0, 12), bought('2026-11-12', 7, 1, '10:00')],
      purchases: [
        { dateKey: '2026-11-12', at: '2026-11-12T11:00:00.000Z', item: 'fire-stone', price: 10 },
      ],
    };
    const { fixes } = reviewBackup(copy, '2026-11-25');
    expect(fixes).toEqual([
      { kind: 'purchaseNotAffordable', dateKey: '2026-11-12', item: 'fire-stone', price: 10 },
    ]);
  });
});
