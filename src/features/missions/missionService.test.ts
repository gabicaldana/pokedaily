import 'fake-indexeddb/auto';
import { createStore } from 'idb-keyval';
import { describe, expect, it } from 'vitest';
import { coinBalance } from '@/domain/coins';
import type { HistoryEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { chooseCompanion } from '@/features/companion/companionService';
import { evolvePokemon } from '@/features/evolution/evolutionService';
import { createIdbStorage } from '@/services/storage/idbStorage';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { MissionConflict, type AppStorage } from '@/services/storage/storage';
import { claimMission, MissionError, sendMission } from './missionService';

const DAY = '2026-12-10';
const AT = (hour: number) => new Date(`${DAY}T${String(hour).padStart(2, '0')}:00:00.000Z`);

const met = (dateKey: string, pokemonId: number): HistoryEntry => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T09:00:00.000Z`,
  late: false,
});

let stores = 0;
const storages: [string, () => AppStorage][] = [
  ['memory', () => createMemoryStorage('misty')],
  ['IndexedDB', () => createIdbStorage(createStore(`pokedaily-missions-${++stores}`, 'kv'))],
];

/**
 * Squirtle (water), Charmander (fire), Eevee and Gastly (ghost) captured; Eevee is the
 * companion.
 */
async function setup(storage: AppStorage) {
  await storage.replaceAll({
    userId: 'misty',
    gifts: [],
    history: [
      met('2026-12-01', 7),
      met('2026-12-02', 4),
      met('2026-12-03', 133),
      met('2026-12-04', 92),
    ],
    collection: Object.fromEntries(
      [7, 4, 133, 92].map((id) => [
        id,
        {
          pokemonId: id,
          discoveredAt: '2026-12-01T09:00:00.000Z',
          captured: true,
          favorite: false,
        },
      ]),
    ),
    companion: { pokemonId: 133, lastBondDay: '2026-12-03' },
    evolutions: [],
    purchases: [],
    missions: [],
  });
  return storage;
}

describe.each(storages)('missions (%s)', (_name, create) => {
  it('send a captured Pokémon to a place of its type', async () => {
    const storage = await setup(create());
    const sent = await sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(10));
    expect(sent).toMatchObject({ dateKey: DAY, slot: 1, place: 'sea', pokemonId: 7 });
    expect(sent.endsAt).toBe(AT(15).toISOString());
    expect(await storage.getMissions()).toEqual([sent]);
  });

  it('refuse the companion, the wrong place and a second one at once', async () => {
    const storage = await setup(create());
    await expect(sendMission(storage, DAY, 'grassland', 133, speciesIndex)).rejects.toThrow(
      'companheiro',
    );
    await expect(sendMission(storage, DAY, 'sea', 4, speciesIndex)).rejects.toThrow(MissionError);
    await sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(10));
    await expect(sendMission(storage, DAY, 'volcano', 4, speciesIndex)).rejects.toThrow('Já tem');
  });

  it('a double tap sends only one', async () => {
    const storage = await setup(create());
    const results = await Promise.allSettled([
      sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(10)),
      sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(10)),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find((r) => r.status === 'rejected');
    expect((failed as PromiseRejectedResult).reason).toBeInstanceOf(MissionConflict);
    expect(await storage.getMissions()).toHaveLength(1);
  });

  it('open what it brought once it is back, only once', async () => {
    const storage = await setup(create());
    const sent = await sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(10));
    await expect(claimMission(storage, sent, DAY, speciesIndex, AT(14))).rejects.toThrow(
      'ainda não voltou',
    );
    const coins = coinBalance(await storage.getHistory(), [], []);
    const { mission, friend } = await claimMission(storage, sent, DAY, speciesIndex, AT(15));
    expect(mission.claimedAt).toBe(AT(15).toISOString());
    expect(mission.reward?.dateKey).toBe(DAY);
    expect(mission.reward?.coins).toBeGreaterThanOrEqual(1);
    expect(await storage.getMissions()).toEqual([mission]);
    expect(
      coinBalance(
        await storage.getHistory(),
        await storage.getPurchases(),
        await storage.getMissions(),
      ),
    ).toBe(coins + mission.reward!.coins);
    expect(friend).toBeNull();
    await expect(claimMission(storage, sent, DAY, speciesIndex, AT(16))).rejects.toThrow(
      'já foi aberto',
    );
    await expect(storage.claimMission(mission)).rejects.toThrow(MissionConflict);
  });

  it('no cap on the day, but each Pokémon goes once a day', async () => {
    const storage = await setup(create());
    const first = await sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(1));
    await claimMission(storage, first, DAY, speciesIndex, AT(6));
    const second = await sendMission(storage, DAY, 'volcano', 4, speciesIndex, AT(6));
    expect(second.slot).toBe(2);
    await claimMission(storage, second, DAY, speciesIndex, AT(11));
    const third = await sendMission(storage, DAY, 'cave', 92, speciesIndex, AT(11));
    expect(third.slot).toBe(3);
    await claimMission(storage, third, DAY, speciesIndex, AT(16));
    await expect(sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(16))).rejects.toThrow(
      'Squirtle precisa descansar',
    );
    // The storage refuses it too, if the screen was old.
    await expect(
      storage.startMission(
        { ...first, slot: 4, startedAt: AT(16).toISOString(), endsAt: AT(21).toISOString() },
        () => ['water'],
      ),
    ).rejects.toThrow(MissionConflict);
    const tomorrow = await sendMission(storage, '2026-12-11', 'sea', 7, speciesIndex, AT(23));
    expect(tomorrow.slot).toBe(1);
  });

  it('one night mission a night, from 20h to 4h, beside a day mission', async () => {
    const storage = await setup(create());
    const local = (day: number, hour: number) => new Date(2026, 11, day, hour);
    await expect(
      sendMission(storage, DAY, 'night', 92, speciesIndex, local(10, 12)),
    ).rejects.toThrow('das 20h às 4h');
    await expect(
      sendMission(storage, DAY, 'night', 7, speciesIndex, local(10, 21)),
    ).rejects.toThrow('não pode ir');
    const day = await sendMission(storage, DAY, 'sea', 7, speciesIndex, local(10, 19));
    // After midnight it is still the night of the 10th.
    const night = await sendMission(storage, '2026-12-11', 'night', 92, speciesIndex, local(11, 1));
    expect(night).toMatchObject({ dateKey: DAY, slot: 0, place: 'night', pokemonId: 92 });
    expect(Date.parse(night.endsAt) - Date.parse(night.startedAt)).toBe(8 * 3_600_000);
    // Gastly is away: no day mission for it now.
    await expect(
      sendMission(storage, '2026-12-11', 'cave', 92, speciesIndex, local(11, 2)),
    ).rejects.toThrow();
    await claimMission(storage, day, '2026-12-11', speciesIndex, local(11, 2));
    await claimMission(storage, night, '2026-12-11', speciesIndex, local(11, 9));
    await expect(
      sendMission(storage, '2026-12-11', 'night', 92, speciesIndex, local(11, 3)),
    ).rejects.toThrow('Esta noite já teve');
    const next = await sendMission(storage, '2026-12-11', 'night', 92, speciesIndex, local(11, 20));
    expect(next.dateKey).toBe('2026-12-11');
  });

  it('while away, it can be neither the companion nor evolve', async () => {
    const storage = await setup(create());
    await storage.saveCompanion({ pokemonId: null, lastBondDay: '2026-12-03' });
    await sendMission(storage, DAY, 'grassland', 133, speciesIndex, AT(10));
    await expect(chooseCompanion(storage, 133, DAY)).rejects.toThrow('mission');
    await expect(evolvePokemon(storage, 133, 134, DAY, 12)).rejects.toThrow('mission');
  });
});

describe('a friend from a mission', () => {
  it('joins the Pokédex captured, with its mission, when the roll brings one', async () => {
    // Only water Pokémon left to meet, and many tries: some mission brings a friend.
    let found = false;
    for (let i = 0; i < 200 && !found; i++) {
      const storage = createMemoryStorage(`user-${i}`);
      await setup(storage);
      await storage.replaceAll({ ...(await readUser(storage)), userId: `user-${i}` });
      const sent = await sendMission(storage, DAY, 'sea', 7, speciesIndex, AT(1));
      const { mission, friend } = await claimMission(storage, sent, DAY, speciesIndex, AT(6));
      if (!friend) continue;
      found = true;
      expect(friend).toMatchObject({
        pokemonId: mission.reward!.friend,
        captured: true,
        metOnMission: { dateKey: DAY, slot: 1 },
      });
      expect((await storage.getCollection())[friend.pokemonId]).toEqual(friend);
      const species = speciesIndex.find((s) => s.id === friend.pokemonId)!;
      expect(species.types.some((t) => t === 'water' || t === 'ice')).toBe(true);
      expect([7, 4, 133]).not.toContain(friend.pokemonId);
    }
    expect(found).toBe(true);
  });
});

async function readUser(storage: AppStorage) {
  return {
    userId: await storage.getUserId(),
    history: await storage.getHistory(),
    collection: await storage.getCollection(),
    companion: await storage.getCompanion(),
    evolutions: await storage.getEvolutions(),
    purchases: await storage.getPurchases(),
    missions: await storage.getMissions(),
    gifts: await storage.getGifts(),
  };
}
