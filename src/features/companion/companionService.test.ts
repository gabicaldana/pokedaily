import { describe, expect, it } from 'vitest';
import type { HistoryEntry } from '@/domain/models';
import { markRevealed } from '@/features/daily/dailyService';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { chooseCompanion, releaseCompanion } from './companionService';

const TODAY = '2026-12-10';
const draw: HistoryEntry = { dateKey: TODAY, pokemonId: 16, revealedAt: null };

async function setup() {
  const storage = createMemoryStorage('misty');
  for (const pokemonId of [4, 7]) {
    await storage.saveCollectionEntry({
      pokemonId,
      discoveredAt: '2026-12-01T10:00:00.000Z',
      captured: true,
      favorite: false,
    });
  }
  await storage.saveHistoryEntry(draw);
  return storage;
}

const bondDays = async (storage: Awaited<ReturnType<typeof setup>>, id: number) =>
  (await storage.getCollection())[id]?.bondDays ?? 0;

describe('companion bond days', () => {
  it('gives +1 when today is revealed on time, once', async () => {
    const storage = await setup();
    await chooseCompanion(storage, 4, TODAY);
    expect(await bondDays(storage, 4)).toBe(0);

    const revealed = await markRevealed(storage, draw);
    await markRevealed(storage, revealed);
    expect(await bondDays(storage, 4)).toBe(1);
    expect((await storage.getCompanion()).lastBondDay).toBe(TODAY);
  });

  it('does not give the same day to a second companion', async () => {
    const storage = await setup();
    await chooseCompanion(storage, 4, TODAY);
    await markRevealed(storage, draw);
    await chooseCompanion(storage, 7, TODAY);
    await chooseCompanion(storage, 4, TODAY);
    expect(await bondDays(storage, 4)).toBe(1);
    expect(await bondDays(storage, 7)).toBe(0);
  });

  it('gives today to a companion chosen after the reveal', async () => {
    const storage = await setup();
    await markRevealed(storage, draw);
    await chooseCompanion(storage, 7, TODAY);
    expect(await bondDays(storage, 7)).toBe(1);
  });

  it('ignores reveals of missed days', async () => {
    const storage = await setup();
    await chooseCompanion(storage, 4, TODAY);
    await markRevealed(storage, draw, true);
    expect(await bondDays(storage, 4)).toBe(0);
  });

  it('refuses Pokémon that are not captured', async () => {
    const storage = await setup();
    await expect(chooseCompanion(storage, 25, TODAY)).rejects.toThrow();
  });

  it('releasing the companion ends the bond but keeps its days', async () => {
    const storage = await setup();
    await markRevealed(storage, draw);
    await chooseCompanion(storage, 4, TODAY);
    await releaseCompanion(storage, 7);
    expect((await storage.getCompanion()).pokemonId).toBe(4);
    await releaseCompanion(storage, 4);
    expect(await storage.getCompanion()).toEqual({ pokemonId: null, lastBondDay: TODAY });
    expect(await bondDays(storage, 4)).toBe(1);
  });
});
