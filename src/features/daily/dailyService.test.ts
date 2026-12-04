import { describe, expect, it } from 'vitest';
import type { SpeciesIndexEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { ensureDailyEntry, markRevealed } from './dailyService';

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
      legendary: false,
      mythical: false,
      generation: 1,
    },
    {
      id: 150,
      name: 'mewtwo',
      types: ['psychic'],
      captureRate: 3,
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
