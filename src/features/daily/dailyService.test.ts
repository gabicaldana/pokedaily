import { describe, expect, it } from 'vitest';
import type { SpeciesIndexEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { ensureDailyEntry, fillMissedDays, markRevealed } from './dailyService';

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
