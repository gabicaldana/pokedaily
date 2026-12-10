import { describe, expect, it } from 'vitest';
import {
  activeCompanion,
  bondDayFor,
  evolutionContext,
  evolutionPaths,
  NO_COMPANION,
} from './companion';
import type { EvolutionContext } from './evolutionRules';
import type { CollectionEntry, HistoryEntry } from './models';
import { getIndexEntry } from './speciesIndex';

const caught = (pokemonId: number, extra: Partial<CollectionEntry> = {}): CollectionEntry => ({
  pokemonId,
  discoveredAt: '2026-12-01T10:00:00.000Z',
  captured: true,
  favorite: false,
  ...extra,
});
const day = (dateKey: string, extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  dateKey,
  pokemonId: 16,
  revealedAt: `${dateKey}T09:00:00`,
  late: false,
  ...extra,
});

const collection = {
  4: caught(4, { bondDays: 2 }),
  7: caught(7),
  25: caught(25, { captured: false }),
};
const withCharmander = { pokemonId: 4, lastBondDay: '2026-12-09' };

describe('activeCompanion', () => {
  it('is the companion only while it is captured', () => {
    expect(activeCompanion(withCharmander, collection)?.pokemonId).toBe(4);
    expect(activeCompanion({ pokemonId: 25, lastBondDay: null }, collection)).toBeUndefined();
    expect(activeCompanion(NO_COMPANION, collection)).toBeUndefined();
  });
});

describe('bondDayFor', () => {
  it('gives +1 for a day revealed on time that has not counted yet', () => {
    const bond = bondDayFor(withCharmander, collection, day('2026-12-10'), '2026-12-10');
    expect(bond?.entry.bondDays).toBe(3);
    expect(bond?.state).toEqual({ pokemonId: 4, lastBondDay: '2026-12-10' });
  });

  it('starts from zero for a Pokémon that never was a companion', () => {
    const bond = bondDayFor(
      { ...withCharmander, pokemonId: 7 },
      collection,
      day('2026-12-10'),
      '2026-12-10',
    );
    expect(bond?.entry.bondDays).toBe(1);
  });

  it('counts each day once, even after switching companions', () => {
    const counted = { pokemonId: 7, lastBondDay: '2026-12-10' };
    expect(bondDayFor(counted, collection, day('2026-12-10'), '2026-12-10')).toBeNull();
  });

  it('never counts an older day after a newer one', () => {
    expect(bondDayFor(withCharmander, collection, day('2026-12-08'), '2026-12-08')).toBeNull();
  });

  it('needs an on-time reveal and a captured companion', () => {
    const today = '2026-12-10';
    const hidden = day(today, { revealedAt: null });
    const late = day(today, { late: true });
    expect(bondDayFor(withCharmander, collection, hidden, today)).toBeNull();
    expect(bondDayFor(withCharmander, collection, late, today)).toBeNull();
    expect(bondDayFor(withCharmander, collection, undefined, today)).toBeNull();
    expect(bondDayFor(NO_COMPANION, collection, day(today), today)).toBeNull();
    const released = { pokemonId: 25, lastBondDay: null };
    expect(bondDayFor(released, collection, day(today), today)).toBeNull();
  });
});

const ctx = (extra: Partial<EvolutionContext> = {}): EvolutionContext => ({
  bondDays: 0,
  bag: {},
  hour: 12,
  owned: new Set(),
  ownedTypes: new Set(),
  ...extra,
});

describe('evolutionPaths', () => {
  it('counts the bond days left (Charmander: level 16 → 3 days)', () => {
    const [path] = evolutionPaths(4, ctx({ bondDays: 2 }));
    expect(path?.evolution.to).toBe(5);
    expect(path?.daysLeft).toBe(1);
    expect(path?.ready).toBe(false);
    expect(evolutionPaths(4, ctx({ bondDays: 3 }))[0]?.ready).toBe(true);
  });

  it('puts the branch that is ready first (Eevee with a Water Stone)', () => {
    const paths = evolutionPaths(133, ctx({ bag: { 'water-stone': 1 } }));
    expect(paths.length).toBeGreaterThan(3);
    expect(paths[0]?.evolution.to).toBe(134);
    expect(paths[0]?.ready).toBe(true);
    expect(paths.slice(1).every((p) => !p.ready)).toBe(true);
  });

  it('leaves out ways for the other gender (Kirlia → Gallade only if male)', () => {
    const female = evolutionPaths(281, ctx({ gender: 'female' })).map((p) => p.evolution.to);
    const male = evolutionPaths(281, ctx({ gender: 'male' })).map((p) => p.evolution.to);
    expect(female).toEqual([282]);
    expect(male.sort()).toEqual([282, 475]);
  });

  it('is empty for species that do not evolve', () => {
    expect(evolutionPaths(132, ctx())).toEqual([]);
  });
});

describe('evolutionContext', () => {
  it('reads bond days, gender, the bag and what is captured', () => {
    const history = [day('2026-12-01', { item: 'water-stone' }), day('2026-12-02', { item: null })];
    const c = evolutionContext(
      caught(4, { bondDays: 5, gender: 'male' }),
      history,
      collection,
      getIndexEntry,
      20,
    );
    expect(c).toMatchObject({ bondDays: 5, gender: 'male', hour: 20, bag: { 'water-stone': 1 } });
    expect([...c.owned].sort()).toEqual([4, 7]);
    expect(c.ownedTypes.has('fire')).toBe(true);
    expect(c.ownedTypes.has('electric')).toBe(false);
  });
});
