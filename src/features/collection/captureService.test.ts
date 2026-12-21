import { describe, expect, it } from 'vitest';
import { bagFrom } from '@/domain/bag';
import { captureSeed, rollGender } from '@/domain/gender';
import { isNatureId, rollNature } from '@/domain/natures';
import { getIndexEntry, speciesIndex } from '@/domain/speciesIndex';
import { ensureDailyEntry, markRevealed } from '@/features/daily/dailyService';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { backfillTraits, capturePokemon } from './captureService';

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
    const nature = collection[pokemonId]?.nature;
    expect(isNatureId(nature)).toBe(true);
    const history = await storage.getHistory();
    expect(history[0]?.item).toBe(first.item);

    await storage.saveCollectionEntry({ ...collection[pokemonId]!, captured: false });
    const again = await capturePokemon(storage, pokemonId);
    expect(again.item).toBeNull();
    expect(again.gender).toBe(first.gender);
    expect(again.entry.nature).toBe(nature);
    expect(bagFrom(await storage.getHistory())).toEqual(first.item ? { [first.item]: 1 } : {});
  });

  it('refuses Pokémon that are not in the Pokédex', async () => {
    const storage = createMemoryStorage('brock');
    await expect(capturePokemon(storage, 25)).rejects.toThrow();
  });
});

describe('backfillTraits', () => {
  it('gives old captures the gender and nature a capture would have rolled, once', async () => {
    const { storage, pokemonId } = await meetToday('erika');
    const old = (await storage.getCollection())[pokemonId]!;
    await storage.saveCollectionEntry({ ...old, captured: true });

    const species = getIndexEntry(pokemonId)!;
    const expected = rollGender(species.genderRate, captureSeed('erika', '2026-12-08', pokemonId));
    const seed = captureSeed('erika', '2026-12-08', pokemonId);
    expect(await backfillTraits(storage)).toBe(1);
    const filled = (await storage.getCollection())[pokemonId];
    expect(filled?.gender).toBe(expected);
    expect(filled?.nature).toBe(rollNature(seed));
    expect(await backfillTraits(storage)).toBe(0);
  });
});
