import { describe, expect, it } from 'vitest';
import { bagFrom } from '@/domain/bag';
import type { HistoryEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { capturePokemon } from '@/features/collection/captureService';
import { ensureDailyEntry, fillMissedDays } from '@/features/daily/dailyService';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { EvolutionConflict } from '@/services/storage/storage';
import { evolvePokemon } from './evolutionService';

const DAY = '2026-12-10';
const met = (dateKey: string, pokemonId: number, item?: string | null): HistoryEntry => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T09:00:00`,
  late: false,
  ...(item !== undefined ? { item } : {}),
});

/** Eevee met on Dec 1st (with a Water Stone) and captured, as the companion. */
async function setup() {
  const storage = createMemoryStorage('misty');
  await storage.saveHistoryEntry(met('2026-12-01', 133, 'water-stone'));
  await storage.saveCollectionEntry({
    pokemonId: 133,
    discoveredAt: '2026-12-01T09:00:00.000Z',
    captured: true,
    favorite: false,
    gender: 'female',
    bondDays: 2,
  });
  await storage.saveCompanion({ pokemonId: 133, lastBondDay: '2026-12-09' });
  return storage;
}

describe('evolvePokemon', () => {
  it('writes the event, both Pokédex rows and the companion', async () => {
    const storage = await setup();
    const out = await evolvePokemon(storage, 133, 134, DAY, 12);
    expect(await storage.getEvolutions()).toEqual([out.event]);
    const collection = await storage.getCollection();
    expect(collection[133]?.captured).toBe(false);
    expect(collection[134]).toMatchObject({ captured: true, gender: 'female' });
    expect(await storage.getCompanion()).toEqual({ pokemonId: 134, lastBondDay: '2026-12-09' });
    expect(bagFrom(await storage.getHistory(), await storage.getEvolutions())).toEqual({});
  });

  it('writes nothing when the data changed in between (a second tap)', async () => {
    const storage = await setup();
    const out = await evolvePokemon(storage, 133, 134, DAY, 12);
    await expect(storage.saveEvolution(out)).rejects.toThrow(EvolutionConflict);
    await expect(evolvePokemon(storage, 133, 134, DAY, 12)).rejects.toThrow(/capturados/);
    expect(await storage.getEvolutions()).toHaveLength(1);
  });

  it('puts the previous form back into the draw and leaves the new one out', async () => {
    const storage = await setup();
    await evolvePokemon(storage, 133, 134, DAY, 12);
    // A small index: Eevee, Vaporeon and Pidgey (a very common species).
    const index = speciesIndex.filter((s) => [16, 133, 134].includes(s.id));
    const drawn = new Set<number>();
    for (let d = 11; d <= 31; d++) {
      const dateKey = `2026-12-${d}`;
      const entry = await ensureDailyEntry(storage, dateKey, index);
      drawn.add(entry.pokemonId);
    }
    expect(drawn.has(134)).toBe(false);
    expect(drawn.has(133)).toBe(true);
  });

  it('gives missed days the same draw they would have had', async () => {
    const storage = await setup();
    await evolvePokemon(storage, 133, 134, '2026-12-02', 12);
    const index = speciesIndex.filter((s) => [16, 133, 134].includes(s.id));
    await fillMissedDays(storage, '2026-12-20', index);
    const filled = (await storage.getHistory()).filter((h) => h.dateKey > '2026-12-01');

    const fresh = await setup();
    await evolvePokemon(fresh, 133, 134, '2026-12-02', 12);
    for (const h of filled) {
      expect((await ensureDailyEntry(fresh, h.dateKey, index)).pokemonId).toBe(h.pokemonId);
    }
    expect(filled.some((h) => h.pokemonId === 134)).toBe(false);
  });

  it('lets the previous form be captured again only after meeting it again', async () => {
    const storage = await setup();
    await evolvePokemon(storage, 133, 134, DAY, 12);
    await expect(capturePokemon(storage, 133)).rejects.toThrow(/not met again/);

    await storage.saveHistoryEntry(met('2026-12-12', 133));
    const again = await capturePokemon(storage, 133);
    expect(again.entry.captured).toBe(true);
    // A new individual: its own gender roll, and the day's item roll is new too.
    expect(again.day?.dateKey).toBe('2026-12-12');
  });
});
