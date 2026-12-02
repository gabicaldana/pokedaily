import { describe, expect, it } from 'vitest';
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

  it('never repeats a Pokémon from earlier days', async () => {
    const storage = createMemoryStorage('oak');
    const ids = new Set<number>();
    for (let day = 1; day <= 60; day++) {
      const date = new Date(2026, 0, day);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      ids.add((await ensureDailyEntry(storage, key, speciesIndex)).pokemonId);
    }
    expect(ids.size).toBe(60);
  });
});

describe('markRevealed', () => {
  it('stamps revealedAt once and persists it', async () => {
    const storage = createMemoryStorage();
    const entry = await ensureDailyEntry(storage, '2026-12-02', speciesIndex);
    const revealed = await markRevealed(storage, entry);
    expect(revealed.revealedAt).not.toBeNull();
    expect(await markRevealed(storage, revealed)).toBe(revealed);
    expect((await storage.getHistory())[0]?.revealedAt).toBe(revealed.revealedAt);
  });
});
