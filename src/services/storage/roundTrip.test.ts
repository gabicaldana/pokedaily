import 'fake-indexeddb/auto';
import { createStore } from 'idb-keyval';
import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, type UserData } from '@/domain/backup';
import { reviewBackup } from '@/domain/backupReview';
import { bagFrom } from '@/domain/bag';
import { coinBalance } from '@/domain/coins';
import { discoveredEntries } from '@/domain/collection';
import { activeCompanion } from '@/domain/companion';
import { excludedFromDraw } from '@/domain/drawPool';
import { createIdbStorage } from './idbStorage';
import { createMemoryStorage } from './memoryStorage';
import { PurchaseConflict, type AppStorage } from './storage';

const TODAY = '2026-12-10';

const met = (dateKey: string, pokemonId: number, item?: string | null) => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T12:00:00.000Z`,
  late: false,
  ...(item !== undefined ? { item } : {}),
});

/**
 * A v8 user: items, a companion with bond days, an evolution, a late reveal, a mission
 * that brought a friend back and one still out, and gifts of each kind (an extra reveal
 * gift already used).
 */
const user: UserData = {
  userId: 'misty',
  gifts: [
    {
      code: 'PRES-AAAA-BBBB',
      dateKey: '2026-12-03',
      at: '2026-12-03T10:00:00.000Z',
      reward: { kind: 'pokemon', pokemonId: 151 },
    },
    {
      code: 'PRES-CCCC-DDDD',
      dateKey: '2026-12-04',
      at: '2026-12-04T09:00:00.000Z',
      reward: { kind: 'coins', amount: 5 },
    },
    {
      code: 'PRES-EEEE-FFFF',
      dateKey: '2026-12-04',
      at: '2026-12-04T09:30:00.000Z',
      reward: { kind: 'item', item: 'moon-stone', amount: 2 },
    },
    {
      code: 'PRES-GGGG-HHHH',
      dateKey: '2026-12-04',
      at: '2026-12-04T09:45:00.000Z',
      reward: { kind: 'extra' },
    },
  ],
  history: [
    met('2026-12-01', 133, 'water-stone'),
    met('2026-12-02', 7, 'water-stone'),
    { dateKey: '2026-12-03', pokemonId: 25, revealedAt: '2026-12-05T08:00:00.000Z', late: true },
    met('2026-12-04', 4, null),
    {
      dateKey: '2026-12-04',
      pokemonId: 39,
      revealedAt: '2026-12-04T13:00:00.000Z',
      late: false,
      extra: 1,
      price: 0,
      gift: 'PRES-GGGG-HHHH',
    },
  ],
  collection: {
    133: {
      pokemonId: 133,
      discoveredAt: '2026-12-01T12:00:00.000Z',
      captured: false,
      favorite: true,
      gender: 'female',
      bondDays: 2,
    },
    134: {
      pokemonId: 134,
      discoveredAt: '2026-12-03T18:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'female',
      bondDays: 0,
      evolvedFrom: { pokemonId: 133, dateKey: '2026-12-03' },
    },
    7: {
      pokemonId: 7,
      discoveredAt: '2026-12-02T12:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'male',
      bondDays: 1,
    },
    25: {
      pokemonId: 25,
      discoveredAt: '2026-12-03T00:00:00.000Z',
      captured: false,
      favorite: false,
    },
    4: {
      pokemonId: 4,
      discoveredAt: '2026-12-04T12:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'male',
    },
    39: {
      pokemonId: 39,
      discoveredAt: '2026-12-04T13:00:00.000Z',
      captured: false,
      favorite: false,
    },
    151: {
      pokemonId: 151,
      discoveredAt: '2026-12-03T10:00:00.000Z',
      captured: true,
      favorite: false,
      gift: 'PRES-AAAA-BBBB',
    },
    120: {
      pokemonId: 120,
      discoveredAt: '2026-12-02T19:00:00.000Z',
      captured: true,
      favorite: false,
      metOnMission: { dateKey: '2026-12-02', slot: 1 },
    },
  },
  companion: { pokemonId: 7, lastBondDay: '2026-12-04' },
  evolutions: [{ dateKey: '2026-12-03', from: 133, to: 134, item: 'water-stone' }],
  purchases: [],
  missions: [
    {
      dateKey: '2026-12-02',
      slot: 1,
      place: 'sea',
      pokemonId: 7,
      startedAt: '2026-12-02T13:00:00.000Z',
      endsAt: '2026-12-02T18:00:00.000Z',
      claimedAt: '2026-12-02T19:00:00.000Z',
      reward: { dateKey: '2026-12-02', coins: 3, item: 'water-stone', friend: 120 },
    },
    {
      dateKey: '2026-12-04',
      slot: 1,
      place: 'volcano',
      pokemonId: 4,
      startedAt: '2026-12-04T13:00:00.000Z',
      endsAt: '2026-12-04T18:00:00.000Z',
    },
  ],
};

async function readAll(storage: AppStorage): Promise<UserData> {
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

/** What the screens show, computed from the data: must not change across a round trip. */
const derived = (d: UserData) => ({
  bag: bagFrom(d.history, d.evolutions, d.purchases, d.missions, d.gifts),
  coins: coinBalance(d.history, d.purchases, d.missions, d.gifts),
  draw: [...excludedFromDraw(d.history, d.evolutions, TODAY, d.missions, d.gifts)].sort(
    (a, b) => a - b,
  ),
  discovered: discoveredEntries(d.history, d.collection, d.evolutions)
    .map((e) => e.pokemonId)
    .sort((a, b) => a - b),
  companion: activeCompanion(d.companion, d.collection)?.pokemonId ?? null,
});

const byDay = (d: UserData) => ({
  ...d,
  history: [...d.history].sort(
    (a, b) => a.dateKey.localeCompare(b.dateKey) || (a.extra ?? 0) - (b.extra ?? 0),
  ),
  gifts: [...d.gifts].sort((a, b) => a.code.localeCompare(b.code)),
});

let stores = 0;
const storages: [string, () => AppStorage][] = [
  ['memory', () => createMemoryStorage('brock', () => 'fresh-id')],
  ['IndexedDB', () => createIdbStorage(createStore(`pokedaily-test-${++stores}`, 'kv'))],
];

describe.each(storages)('backup v8 round trip (%s)', (_name, create) => {
  it('saves, wipes and restores everything, and the screens show the same', async () => {
    const storage = create();
    await storage.replaceAll(user);
    const before = await readAll(storage);

    const text = JSON.stringify(createBackup(before, 'pastel', new Date(`${TODAY}T20:00:00Z`)));

    await storage.clearAll();
    const wiped = await readAll(storage);
    expect(wiped.history).toEqual([]);
    expect(wiped.collection).toEqual({});
    expect(wiped.evolutions).toEqual([]);
    expect(wiped.userId).not.toBe('misty');

    const file = parseBackup(text);
    expect(file.version).toBe(8);
    expect(file.skin).toBe('pastel');
    const { data, fixes } = reviewBackup(file, TODAY);
    expect(fixes).toEqual([]);
    await storage.replaceAll(data);

    const after = await readAll(storage);
    expect(byDay(after)).toEqual(byDay(user));
    expect(derived(after)).toEqual(derived(user));
    expect(derived(after)).toEqual({
      bag: { 'moon-stone': 2, 'water-stone': 2 },
      coins: 11,
      draw: [4, 7, 39, 120, 134, 151],
      discovered: [4, 7, 39, 120, 133, 134, 151],
      companion: 7,
    });
  });

  it('restores the corrected data of an incoherent copy', async () => {
    const storage = create();
    const incoherent: UserData = {
      ...user,
      collection: { ...user.collection, 133: { ...user.collection[133]!, captured: true } },
      companion: { pokemonId: 133, lastBondDay: '2026-12-04' },
    };
    const file = parseBackup(JSON.stringify(createBackup(incoherent)));
    const { data, fixes } = reviewBackup(file, TODAY);
    expect(fixes.map((f) => f.kind)).toEqual(['recaptureBlocked', 'companionNotCaptured']);

    await storage.replaceAll(data);
    const after = await readAll(storage);
    expect(after.collection[133]?.captured).toBe(false);
    expect(after.companion).toEqual({ pokemonId: null, lastBondDay: '2026-12-04' });
    expect(reviewBackup(after, TODAY).fixes).toEqual([]);
  });
});

describe.each(storages)('purchases (%s)', (_name, create) => {
  /** Ten days revealed on time: ten coins. */
  const saver: UserData = {
    ...user,
    history: Array.from({ length: 10 }, (_, i) => met(`2026-11-${String(i + 20)}`, i + 10, null)),
    collection: {},
    companion: { pokemonId: null, lastBondDay: null },
    evolutions: [],
    missions: [],
    gifts: [],
  };
  const stone = {
    dateKey: '2026-11-29',
    at: '2026-11-29T13:00:00.000Z',
    item: 'fire-stone',
    price: 10,
  };

  it('spends coins atomically and refuses what cannot be paid', async () => {
    const storage = create();
    await storage.replaceAll(saver);
    await storage.savePurchase(stone);
    expect(await storage.getPurchases()).toEqual([stone]);
    await expect(
      storage.savePurchase({ ...stone, at: '2026-11-29T13:01:00.000Z' }),
    ).rejects.toBeInstanceOf(PurchaseConflict);
    const both = await Promise.allSettled([
      storage.savePurchase({ ...stone, at: '2026-11-29T14:00:00.000Z' }),
      storage.savePurchase({ ...stone, at: '2026-11-29T14:00:01.000Z' }),
    ]);
    expect(both.every((r) => r.status === 'rejected')).toBe(true);
    expect(await storage.getPurchases()).toEqual([stone]);
  });

  it('go into the backup, come back on restore and are wiped by "Apagar tudo"', async () => {
    const storage = create();
    await storage.replaceAll(saver);
    await storage.savePurchase(stone);
    const before = await readAll(storage);
    expect(coinBalance(before.history, before.purchases)).toBe(0);
    expect(bagFrom(before.history, before.evolutions, before.purchases)).toEqual({
      'fire-stone': 1,
    });

    const text = JSON.stringify(createBackup(before));
    await storage.clearAll();
    expect(await storage.getPurchases()).toEqual([]);

    const { data, fixes } = reviewBackup(parseBackup(text), TODAY);
    expect(fixes).toEqual([]);
    await storage.replaceAll(data);
    expect(await storage.getPurchases()).toEqual([stone]);
  });
});

describe.each(storages)('push device (%s)', (_name, create) => {
  const device = {
    id: '3f2b8c1e-9a4d-4e6f-8b21-5c7d9e0a1b2c',
    secret: 's'.repeat(43),
    notifyMidnight: true,
    notifyMorning: false,
  };

  it('saves, reads and deletes it', async () => {
    const storage = create();
    expect(await storage.getPushDevice()).toBeNull();
    await storage.savePushDevice(device);
    expect(await storage.getPushDevice()).toEqual(device);
    await storage.savePushDevice({ ...device, notifyMorning: true });
    expect(await storage.getPushDevice()).toEqual({ ...device, notifyMorning: true });
    await storage.savePushDevice(null);
    expect(await storage.getPushDevice()).toBeNull();
  });

  it('stays out of the backup and survives a restore', async () => {
    const storage = create();
    await storage.replaceAll(user);
    await storage.savePushDevice(device);
    const text = JSON.stringify(createBackup(await readAll(storage)));
    expect(text).not.toContain(device.secret);
    expect(text).not.toContain(device.id);

    await storage.replaceAll(reviewBackup(parseBackup(text), TODAY).data);
    expect(await storage.getPushDevice()).toEqual(device);
  });

  it('goes with "Apagar tudo"', async () => {
    const storage = create();
    await storage.savePushDevice(device);
    await storage.clearAll();
    expect(await storage.getPushDevice()).toBeNull();
  });
});
