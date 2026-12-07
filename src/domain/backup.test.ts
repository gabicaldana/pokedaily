import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { BackupError, backupFileName, createBackup, parseBackup, type UserData } from './backup';

const data: UserData = {
  userId: 'misty',
  history: [
    { dateKey: '2026-12-02', pokemonId: 7, revealedAt: '2026-12-02T10:00:00.000Z' },
    { dateKey: '2026-12-01', pokemonId: 25, revealedAt: '2026-12-03T09:00:00.000Z', late: true },
    { dateKey: '2026-12-03', pokemonId: 120, revealedAt: null },
  ],
  collection: {
    7: { pokemonId: 7, discoveredAt: '2026-12-02T10:00:00.000Z', captured: true, favorite: false },
  },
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
    ]);
    expect(parsed.skin).toBe('pixel');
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
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ]);
    expect(await storage.getCollection()).toEqual(data.collection);

    await storage.clearAll();
    expect(await storage.getHistory()).toEqual([]);
    expect(await storage.getCollection()).toEqual({});
    expect(await storage.getUserId()).toBe('new-1');
    expect(await storage.getUserId()).toBe('new-1');
  });
});
