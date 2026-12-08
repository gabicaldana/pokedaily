import { describe, expect, it } from 'vitest';
import { dexProgress, discoveredEntries, filterDex, parseDexNumber } from './collection';
import type { CollectionEntry, HistoryEntry, SpeciesIndexEntry } from './models';

const species = (id: number, name: string, types: string[]): SpeciesIndexEntry => ({
  id,
  name,
  types,
  captureRate: 45,
  genderRate: 4,
  legendary: false,
  mythical: false,
  generation: 1,
});

const index = [
  species(1, 'bulbasaur', ['grass', 'poison']),
  species(4, 'charmander', ['fire']),
  species(25, 'pikachu', ['electric']),
  species(122, 'mr-mime', ['psychic', 'fairy']),
];

const entry = (pokemonId: number, over: Partial<CollectionEntry> = {}): CollectionEntry => ({
  pokemonId,
  discoveredAt: `2026-12-0${pokemonId % 9}T10:00:00Z`,
  captured: false,
  favorite: false,
  ...over,
});

const collection = {
  1: entry(1, { captured: true }),
  25: entry(25, { favorite: true }),
  122: entry(122),
};

describe('discoveredEntries', () => {
  it("hides today's draw until it is revealed", () => {
    const history: HistoryEntry[] = [
      { dateKey: '2026-12-01', pokemonId: 1, revealedAt: '2026-12-01T09:00:00Z' },
      { dateKey: '2026-12-02', pokemonId: 25, revealedAt: '2026-12-02T09:00:00Z' },
      { dateKey: '2026-12-03', pokemonId: 122, revealedAt: null },
    ];
    expect(discoveredEntries(history, collection).map((e) => e.pokemonId)).toEqual([1, 25]);
  });

  it('leaves out missed days peeked at later, unless met on another day', () => {
    const history: HistoryEntry[] = [
      { dateKey: '2026-12-01', pokemonId: 1, revealedAt: '2026-12-03T09:00:00Z', late: true },
      { dateKey: '2026-12-02', pokemonId: 25, revealedAt: '2026-12-03T09:00:00Z', late: true },
      { dateKey: '2026-12-03', pokemonId: 25, revealedAt: '2026-12-03T09:00:00Z', late: false },
    ];
    expect(discoveredEntries(history, collection).map((e) => e.pokemonId)).toEqual([25, 122]);
  });
});

describe('filterDex', () => {
  const discovered = Object.values(collection);
  const base = { view: 'discovered', query: '', type: null, sort: 'number' } as const;
  const ids = (slots: { species: { id: number } }[]) => slots.map((s) => s.species.id);

  it('filters by view', () => {
    expect(ids(filterDex(index, discovered, base))).toEqual([1, 25, 122]);
    expect(ids(filterDex(index, discovered, { ...base, view: 'captured' }))).toEqual([1]);
    expect(ids(filterDex(index, discovered, { ...base, view: 'favorites' }))).toEqual([25]);
    const all = filterDex(index, discovered, { ...base, view: 'all' });
    expect(ids(all)).toEqual([1, 4, 25, 122]);
    expect(all[1]?.entry).toBeNull();
  });

  it('searches names (accent/case-insensitive) and numbers without spoiling', () => {
    expect(ids(filterDex(index, discovered, { ...base, query: 'MR. M' }))).toEqual([122]);
    expect(ids(filterDex(index, discovered, { ...base, query: '#025' }))).toEqual([25]);
    const all = { ...base, view: 'all' } as const;
    expect(ids(filterDex(index, discovered, { ...all, query: 'charm' }))).toEqual([]);
    expect(ids(filterDex(index, discovered, { ...all, query: '4' }))).toEqual([4]);
  });

  it('filters by type and sorts by most recent', () => {
    expect(ids(filterDex(index, discovered, { ...base, type: 'fairy' }))).toEqual([122]);
    expect(ids(filterDex(index, discovered, { ...base, sort: 'recent' }))).toEqual([25, 122, 1]);
  });
});

describe('helpers', () => {
  it('parses dex numbers', () => {
    expect(parseDexNumber('#0025')).toBe(25);
    expect(parseDexNumber('pika')).toBeNull();
  });

  it('counts progress', () => {
    expect(dexProgress(Object.values(collection), 1025)).toEqual({
      discovered: 3,
      captured: 1,
      favorites: 1,
      total: 1025,
    });
  });
});
