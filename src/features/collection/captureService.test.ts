import { describe, expect, it } from 'vitest';
import { bagFrom } from '@/domain/bag';
import { speciesIndex } from '@/domain/speciesIndex';
import { ensureDailyEntry, markRevealed } from '@/features/daily/dailyService';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { capturePokemon } from './captureService';

async function meetToday(user: string) {
  const storage = createMemoryStorage(user);
  const entry = await ensureDailyEntry(storage, '2026-12-08', speciesIndex);
  await markRevealed(storage, entry);
  return { storage, pokemonId: entry.pokemonId };
}

describe('capturePokemon', () => {
  it('saves the capture and the item roll, and never gives the item twice', async () => {
    const { storage, pokemonId } = await meetToday('misty');
    const first = await capturePokemon(storage, pokemonId);

    const collection = await storage.getCollection();
    expect(collection[pokemonId]?.captured).toBe(true);
    expect(collection[pokemonId]?.gender).toBe(first.gender);
    const history = await storage.getHistory();
    expect(history[0]?.item).toBe(first.item);

    await storage.saveCollectionEntry({ ...collection[pokemonId]!, captured: false });
    const again = await capturePokemon(storage, pokemonId);
    expect(again.item).toBeNull();
    expect(again.gender).toBe(first.gender);
    expect(bagFrom(await storage.getHistory())).toEqual(first.item ? { [first.item]: 1 } : {});
  });

  it('refuses Pokémon that are not in the Pokédex', async () => {
    const storage = createMemoryStorage('brock');
    await expect(capturePokemon(storage, 25)).rejects.toThrow();
  });
});
