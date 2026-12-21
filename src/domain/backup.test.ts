import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { NO_COMPANION } from './companion';
import { BackupError, backupFileName, createBackup, parseBackup, type UserData } from './backup';

const data: UserData = {
  userId: 'misty',
  gifts: [],
  history: [
    {
      dateKey: '2026-12-02',
      pokemonId: 7,
      revealedAt: '2026-12-02T10:00:00.000Z',
      item: 'water-stone',
    },
    { dateKey: '2026-12-04', pokemonId: 8, revealedAt: '2026-12-04T10:00:00.000Z', item: null },
    { dateKey: '2026-12-01', pokemonId: 25, revealedAt: '2026-12-03T09:00:00.000Z', late: true },
    { dateKey: '2026-12-03', pokemonId: 120, revealedAt: null },
  ],
  collection: {
    7: {
      pokemonId: 7,
      discoveredAt: '2026-12-02T10:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'female',
      nature: 'adamant',
      bondDays: 2,
    },
    8: {
      pokemonId: 8,
      discoveredAt: '2026-12-05T10:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'male',
      evolvedFrom: { pokemonId: 7, dateKey: '2026-12-05' },
    },
  },
  companion: { pokemonId: 7, lastBondDay: '2026-12-04' },
  evolutions: [{ dateKey: '2026-12-05', from: 7, to: 8 }],
  purchases: [
    { dateKey: '2026-12-05', at: '2026-12-05T11:00:00.000Z', item: 'fire-stone', price: 10 },
  ],
  missions: [
    {
      dateKey: '2026-12-04',
      slot: 1,
      place: 'sea',
      pokemonId: 7,
      startedAt: '2026-12-04T09:00:00.000Z',
      endsAt: '2026-12-04T14:00:00.000Z',
      claimedAt: '2026-12-04T15:00:00.000Z',
      reward: { dateKey: '2026-12-04', coins: 2, item: 'water-stone', friend: null },
    },
  ],
};

describe('backup', () => {
  it('round-trips through JSON', () => {
    const file = createBackup(data, 'pixel', new Date('2026-12-07T12:00:00Z'));
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed).toEqual(file);
    expect(parsed.history.map((h) => h.dateKey)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(parsed.skin).toBe('pixel');
  });

  it('still loads version 1 copies (no gender, items or companion yet)', () => {
    const v1: Record<string, unknown> = {
      ...createBackup({
        userId: 'misty',
        gifts: [],
        history: [{ dateKey: '2026-12-01', pokemonId: 7, revealedAt: null }],
        collection: {},
        companion: NO_COMPANION,
        evolutions: [],
        purchases: [],
        missions: [],
      }),
      version: 1,
    };
    delete v1.companion;
    delete v1.evolutions;
    const parsed = parseBackup(JSON.stringify(v1));
    expect(parsed.history[0]).not.toHaveProperty('item');
    expect(parsed.companion).toEqual(NO_COMPANION);
    expect(parsed.evolutions).toEqual([]);
  });

  it('still loads version 2 copies (no evolutions yet)', () => {
    const v2: Record<string, unknown> = { ...createBackup(data), version: 2 };
    delete v2.evolutions;
    const parsed = parseBackup(JSON.stringify(v2));
    expect(parsed.version).toBe(9);
    expect(parsed.companion).toEqual(data.companion);
    expect(parsed.evolutions).toEqual([]);
  });

  it('keeps the evolutions in order and rejects damaged ones', () => {
    const evolutions = [
      { dateKey: '2026-12-06', from: 133, to: 134, item: 'water-stone' },
      { dateKey: '2026-12-05', from: 7, to: 8 },
    ];
    const file = { ...createBackup(data), evolutions };
    expect(parseBackup(JSON.stringify(file)).evolutions).toEqual(evolutions);
    for (const bad of [
      [{ dateKey: '2026-12-05', from: 7, to: 7 }],
      [{ dateKey: '2026-13-05', from: 7, to: 8 }],
      [{ dateKey: '2026-12-05', from: 7, to: 8, item: 'Pedra Água' }],
      [{ dateKey: '2026-12-05', from: 7 }],
      { 0: { dateKey: '2026-12-05', from: 7, to: 8 } },
    ]) {
      const broken = { ...createBackup(data), evolutions: bad };
      expect(() => parseBackup(JSON.stringify(broken))).toThrow(/evoluções/);
    }
  });

  it('still loads version 3 copies (no purchases yet)', () => {
    const v3: Record<string, unknown> = { ...createBackup(data), version: 3 };
    delete v3.purchases;
    const parsed = parseBackup(JSON.stringify(v3));
    expect(parsed.version).toBe(9);
    expect(parsed.purchases).toEqual([]);
  });

  it('keeps the purchases in order and rejects damaged ones', () => {
    const later = {
      dateKey: '2026-12-06',
      at: '2026-12-06T09:00:00.000Z',
      item: 'up-grade',
      price: 20,
    };
    const file = { ...createBackup(data), purchases: [later, ...data.purchases] };
    expect(parseBackup(JSON.stringify(file)).purchases).toEqual([...data.purchases, later]);
    for (const bad of [
      [{ ...later, price: 0 }],
      [{ ...later, price: 2.5 }],
      [{ ...later, price: '20' }],
      [{ ...later, item: 'Pedra Fogo' }],
      [{ ...later, dateKey: '2026-12-32' }],
      [{ ...later, at: 'ontem' }],
      { 0: later },
    ]) {
      const broken = { ...createBackup(data), purchases: bad };
      expect(() => parseBackup(JSON.stringify(broken))).toThrow(/compras/);
    }
  });

  it('checks the companion (whether it is captured is left to reviewBackup)', () => {
    const released = {
      ...createBackup(data),
      companion: { pokemonId: 25, lastBondDay: '2026-12-04' },
    };
    expect(parseBackup(JSON.stringify(released)).companion).toEqual({
      pokemonId: 25,
      lastBondDay: '2026-12-04',
    });
    for (const companion of [{ pokemonId: '7', lastBondDay: null }, { pokemonId: 7 }, 7]) {
      const file = { ...createBackup(data), companion };
      expect(() => parseBackup(JSON.stringify(file))).toThrow(/companheiro/);
    }
  });

  it('rejects a damaged gender, item or evolution', () => {
    const entry = data.collection[7]!;
    for (const bad of [
      { gender: 'other' },
      { nature: 3 },
      { bondDays: -1 },
      { evolvedFrom: { pokemonId: 0 } },
    ]) {
      const file = { ...createBackup(data), collection: { 7: { ...entry, ...bad } } };
      expect(() => parseBackup(JSON.stringify(file))).toThrow(/Pokédex/);
    }
    const badItem = {
      ...createBackup(data),
      history: [{ dateKey: '2026-12-01', pokemonId: 1, revealedAt: null, item: 'Pedra!' }],
    };
    expect(() => parseBackup(JSON.stringify(badItem))).toThrow(/histórico/);
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"hello":1}')).toThrow(/não é uma cópia/);
    expect(() => parseBackup('[]')).toThrow(BackupError);
  });

  it('rejects backups from a newer version', () => {
    const file = { ...createBackup(data), version: 99 };
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/versão mais nova/);
  });

  it('rejects damaged entries', () => {
    const badDay = {
      ...createBackup(data),
      history: [{ dateKey: '2026-02-30', pokemonId: 1, revealedAt: null }],
    };
    expect(() => parseBackup(JSON.stringify(badDay))).toThrow(/histórico/);
    const badId = {
      ...createBackup(data),
      history: [{ dateKey: '2026-12-01', pokemonId: '1', revealedAt: null }],
    };
    expect(() => parseBackup(JSON.stringify(badId))).toThrow(BackupError);
    const badDex = { ...createBackup(data), collection: { 7: { pokemonId: 7, captured: 'yes' } } };
    expect(() => parseBackup(JSON.stringify(badDex))).toThrow(/Pokédex/);
  });

  it('drops unknown fields and keeps one draw per day', () => {
    const file = {
      ...createBackup(data),
      extra: true,
      history: [
        { dateKey: '2026-12-01', pokemonId: 1, revealedAt: null, junk: 1 },
        { dateKey: '2026-12-01', pokemonId: 4, revealedAt: null },
      ],
    };
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.history).toEqual([{ dateKey: '2026-12-01', pokemonId: 4, revealedAt: null }]);
    expect(parsed).not.toHaveProperty('extra');
  });

  it('names the file by date', () => {
    expect(backupFileName('2026-12-07')).toBe('pokedaily-copia-2026-12-07.json');
  });
});

describe('storage export / replace / clear', () => {
  it('restores a backup and starts over with a new id after clearing', async () => {
    let n = 0;
    const storage = createMemoryStorage('brock', () => `new-${++n}`);
    await storage.replaceAll(data);
    expect(await storage.getUserId()).toBe('misty');
    expect((await storage.getHistory()).map((h) => h.dateKey)).toEqual([
      '2026-12-04',
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ]);
    expect(await storage.getCollection()).toEqual(data.collection);
    expect(await storage.getCompanion()).toEqual(data.companion);
    expect(await storage.getEvolutions()).toEqual(data.evolutions);

    await storage.clearAll();
    expect(await storage.getEvolutions()).toEqual([]);
    expect(await storage.getHistory()).toEqual([]);
    expect(await storage.getCollection()).toEqual({});
    expect(await storage.getCompanion()).toEqual(NO_COMPANION);
    expect(await storage.getUserId()).toBe('new-1');
    expect(await storage.getUserId()).toBe('new-1');
  });
});
