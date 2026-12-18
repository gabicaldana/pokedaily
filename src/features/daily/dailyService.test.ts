import { describe, expect, it } from 'vitest';
import type { SpeciesIndexEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { coinBalance } from '@/domain/coins';
import { dayNumber, fromDayNumber } from '@/domain/history';
import { ExtraRevealConflict } from '@/services/storage/storage';
import { buyExtraReveal, ensureDailyEntry, fillMissedDays, markRevealed } from './dailyService';

describe('ensureDailyEntry', () => {
  it('persists the first draw and returns the same entry afterwards', async () => {
    const storage = createMemoryStorage('misty');
    const first = await ensureDailyEntry(storage, '2026-12-02', speciesIndex);
    const again = await ensureDailyEntry(storage, '2026-12-02', speciesIndex);
    expect(again).toEqual(first);
    expect(first.revealedAt).toBeNull();
    expect((await storage.getCollection())[first.pokemonId]?.captured).toBe(false);
  });

  it('keeps the saved pick even if the index changes later', async () => {
    const storage = createMemoryStorage('brock');
    const first = await ensureDailyEntry(storage, '2026-12-02', speciesIndex);
    const again = await ensureDailyEntry(storage, '2026-12-02', speciesIndex.slice(0, 1));
    expect(again.pokemonId).toBe(first.pokemonId);
  });

  it('never repeats a Pokémon already met on an earlier day', async () => {
    const storage = createMemoryStorage('oak');
    const ids = new Set<number>();
    for (let day = 1; day <= 60; day++) {
      const date = new Date(2026, 0, day);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const entry = await ensureDailyEntry(storage, key, speciesIndex);
      await markRevealed(storage, entry);
      ids.add(entry.pokemonId);
    }
    expect(ids.size).toBe(60);
  });

  // A very common species and a near-impossible one: the common one wins unless excluded.
  const pair: SpeciesIndexEntry[] = [
    {
      id: 16,
      name: 'pidgey',
      types: ['normal'],
      captureRate: 255,
      genderRate: 4,
      legendary: false,
      mythical: false,
      generation: 1,
    },
    {
      id: 150,
      name: 'mewtwo',
      types: ['psychic'],
      captureRate: 3,
      genderRate: 4,
      legendary: true,
      mythical: false,
      generation: 1,
    },
  ];

  it('excludes a Pokémon met on time', async () => {
    const storage = createMemoryStorage('ash');
    const first = await ensureDailyEntry(storage, '2026-12-01', pair);
    await markRevealed(storage, first);
    const next = await ensureDailyEntry(storage, '2026-12-02', pair);
    expect(next.pokemonId).not.toBe(first.pokemonId);
  });

  it('puts missed and late-peeked days back in the pool', async () => {
    const storage = createMemoryStorage('ash');
    const first = await ensureDailyEntry(storage, '2026-12-01', pair);
    expect(first.pokemonId).toBe(16);
    // Day 2: never revealed.
    expect((await ensureDailyEntry(storage, '2026-12-02', pair)).pokemonId).toBe(16);
    // Day 1 peeked at later from the History: still not met.
    await markRevealed(storage, first, true);
    expect((await ensureDailyEntry(storage, '2026-12-03', pair)).pokemonId).toBe(16);
  });
});

describe('markRevealed', () => {
  it('stamps revealedAt once and persists it', async () => {
    const storage = createMemoryStorage();
    const entry = await ensureDailyEntry(storage, '2026-12-02', speciesIndex);
    const revealed = await markRevealed(storage, entry);
    expect(revealed.revealedAt).not.toBeNull();
    expect(revealed.late).toBe(false);
    expect(await markRevealed(storage, revealed)).toBe(revealed);
    expect((await storage.getHistory())[0]?.revealedAt).toBe(revealed.revealedAt);
  });
});

describe('fillMissedDays', () => {
  it('gives skipped days the draw they would have had, hidden and outside the Pokédex', async () => {
    // Reference: a user who opened the app every day without revealing anything.
    const everyDay = createMemoryStorage('gary');
    const expected: number[] = [];
    for (const key of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) {
      expected.push((await ensureDailyEntry(everyDay, key, speciesIndex)).pokemonId);
    }

    // Same user, but only opened the app on the 1st and the 4th.
    const storage = createMemoryStorage('gary');
    await ensureDailyEntry(storage, '2026-12-01', speciesIndex);
    const filled = await fillMissedDays(storage, '2026-12-04', speciesIndex);
    expect(filled).toBe(2);

    const history = await storage.getHistory();
    expect(history.map((e) => e.dateKey)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
    expect(history.every((e) => e.revealedAt === null)).toBe(true);
    expect([...history].reverse().map((e) => e.pokemonId)).toEqual(expected.slice(0, 3));
    expect(Object.keys(await storage.getCollection())).toEqual([String(expected[0])]);

    // Nothing left to fill, and existing days are never touched.
    expect(await fillMissedDays(storage, '2026-12-04', speciesIndex)).toBe(0);
  });

  it('does not overwrite a day saved meanwhile', async () => {
    const storage = createMemoryStorage('may');
    await storage.saveHistoryEntry({ dateKey: '2026-12-01', pokemonId: 1, revealedAt: null });
    await storage.addHistoryEntries([
      { dateKey: '2026-12-01', pokemonId: 2, revealedAt: null },
      { dateKey: '2026-12-02', pokemonId: 3, revealedAt: null },
    ]);
    expect((await storage.getHistory()).map((e) => e.pokemonId)).toEqual([3, 1]);
  });
});

describe('buyExtraReveal', () => {
  /** A storage whose user revealed `n` days on time, the last one being `today`. */
  async function veteran(n: number, today = '2026-12-20') {
    const storage = createMemoryStorage('ash');
    const first = dayNumber(today) - n + 1;
    for (let d = first; d <= dayNumber(today); d++) {
      const entry = await ensureDailyEntry(storage, fromDayNumber(d), speciesIndex);
      await markRevealed(storage, entry);
    }
    return storage;
  }

  it('reveals another Pokémon of the same day, for 10 × its order', async () => {
    const storage = await veteran(40);
    const now = new Date('2026-12-20T15:00:00.000Z');
    const first = await buyExtraReveal(storage, '2026-12-20', speciesIndex, now);
    const second = await buyExtraReveal(storage, '2026-12-20', speciesIndex, now);
    expect(first).toMatchObject({ extra: 1, price: 10, late: false });
    expect(second).toMatchObject({ extra: 2, price: 20 });
    expect(first.revealedAt).toBe(now.toISOString());

    const history = await storage.getHistory();
    const today = history.filter((h) => h.dateKey === '2026-12-20');
    expect(new Set(today.map((h) => h.pokemonId)).size).toBe(3);
    const collection = await storage.getCollection();
    expect(collection[second.pokemonId]?.captured).toBe(false);
    expect(coinBalance(history, [])).toBe(40 - 30);
    // The day's own draw is still the one Today shows.
    expect((await ensureDailyEntry(storage, '2026-12-20', speciesIndex)).extra).toBeUndefined();
  });

  it('needs the day revealed and the coins', async () => {
    const storage = createMemoryStorage('gary');
    await ensureDailyEntry(storage, '2026-12-20', speciesIndex);
    await expect(buyExtraReveal(storage, '2026-12-20', speciesIndex)).rejects.toThrow(
      'Revele primeiro',
    );
    const poor = await veteran(9);
    await expect(buyExtraReveal(poor, '2026-12-20', speciesIndex)).rejects.toThrow('Moedas');
  });

  it('pays an extra with a gift, oldest first, without coins', async () => {
    const storage = await veteran(1);
    const gift = (code: string, at: string) => ({
      code,
      dateKey: '2026-12-19',
      at,
      reward: { kind: 'extra' } as const,
    });
    await storage.saveGift(gift('PRES-BBBB-BBBB', '2026-12-19T12:00:00.000Z'));
    await storage.saveGift(gift('PRES-AAAA-AAAA', '2026-12-19T10:00:00.000Z'));
    await expect(buyExtraReveal(storage, '2026-12-20', speciesIndex)).rejects.toThrow('Moedas');

    const first = await buyExtraReveal(storage, '2026-12-20', speciesIndex, undefined, {
      gift: true,
    });
    expect(first).toMatchObject({ extra: 1, price: 0, gift: 'PRES-AAAA-AAAA' });
    const second = await buyExtraReveal(storage, '2026-12-20', speciesIndex, undefined, {
      gift: true,
    });
    expect(second).toMatchObject({ extra: 2, price: 0, gift: 'PRES-BBBB-BBBB' });
    await expect(
      buyExtraReveal(storage, '2026-12-20', speciesIndex, undefined, { gift: true }),
    ).rejects.toThrow('já foi usada');
    expect(coinBalance(await storage.getHistory(), [])).toBe(1);
  });

  it('refuses a stale extra (a second tap) without writing', async () => {
    const storage = await veteran(15);
    const entry = await buyExtraReveal(storage, '2026-12-20', speciesIndex);
    await expect(storage.saveExtraReveal(entry)).rejects.toBeInstanceOf(ExtraRevealConflict);
    const stale = { ...entry, pokemonId: 1, extra: 2, price: 20 };
    await expect(storage.saveExtraReveal(stale)).rejects.toBeInstanceOf(ExtraRevealConflict);
    expect((await storage.getHistory()).filter((h) => h.extra)).toHaveLength(1);
  });
});
