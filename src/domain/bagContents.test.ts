import { describe, expect, it } from 'vitest';
import { bagEntries, itemUsers } from './bagContents';
import type { EvolutionContext } from './evolutionRules';
import type { CollectionEntry } from './models';

const caught = (pokemonId: number, extra: Partial<CollectionEntry> = {}): CollectionEntry => ({
  pokemonId,
  discoveredAt: '2026-12-01T10:00:00.000Z',
  captured: true,
  favorite: false,
  ...extra,
});
const dex = (...entries: CollectionEntry[]) =>
  Object.fromEntries(entries.map((e) => [e.pokemonId, e]));
const ctx = (bag: Record<string, number>, hour = 12): EvolutionContext => ({
  bondDays: 0,
  bag,
  hour,
  owned: new Set(),
  ownedTypes: new Set(),
});

describe('bagEntries', () => {
  it('lists each item with its count and the captured Pokémon that can use it', () => {
    const entries = bagEntries(
      ctx({ 'water-stone': 1, 'fire-stone': 2, 'moon-stone': 1 }),
      dex(caught(133)),
    );
    expect(entries).toEqual([
      { item: 'water-stone', count: 1, users: [{ pokemonId: 133, to: 134, ready: true }] },
      { item: 'fire-stone', count: 2, users: [{ pokemonId: 133, to: 136, ready: true }] },
      { item: 'moon-stone', count: 1, users: [] },
    ]);
  });

  it('leaves out Pokémon that are only discovered and items with nothing left', () => {
    expect(
      bagEntries(ctx({ 'water-stone': 1, 'fire-stone': 0 }), dex(caught(133, { captured: false }))),
    ).toEqual([{ item: 'water-stone', count: 1, users: [] }]);
  });

  it('leaves out ways whose new species is already captured', () => {
    const [water] = bagEntries(ctx({ 'water-stone': 1 }), dex(caught(133), caught(134)));
    expect(water!.users).toEqual([]);
  });

  it('leaves out ways only the other gender can take', () => {
    const [dawn] = bagEntries(
      ctx({ 'dawn-stone': 1 }),
      dex(caught(281, { gender: 'female' }), caught(361, { gender: 'female' })),
    );
    expect(dawn!.users).toEqual([{ pokemonId: 361, to: 478, ready: true }]);
  });

  it('marks as ready only who meets every other condition too, ready first', () => {
    // Happiny holds an Oval Stone by day after 3 bond days.
    const bag = { 'oval-stone': 1, 'thunder-stone': 1 };
    const happiny = (bondDays: number) => caught(440, { bondDays });
    expect(bagEntries(ctx(bag, 12), dex(happiny(3)))[0]!.users[0]!.ready).toBe(true);
    expect(bagEntries(ctx(bag, 22), dex(happiny(3)))[0]!.users[0]!.ready).toBe(false);
    expect(bagEntries(ctx(bag, 12), dex(happiny(1)))[0]!.users[0]!.ready).toBe(false);

    const [, thunder] = bagEntries(ctx(bag), dex(caught(25), caught(133)));
    expect(thunder!.users.map((u) => u.pokemonId)).toEqual([25, 133]);
  });
});

describe('itemUsers', () => {
  it('lists who could use an item that is not in the bag (for the shop)', () => {
    const users = itemUsers(ctx({}), dex(caught(133), caught(440, { bondDays: 3 })));
    expect(users.get('water-stone')).toEqual([{ pokemonId: 133, to: 134, ready: true }]);
    expect(users.get('oval-stone')).toEqual([{ pokemonId: 440, to: 113, ready: true }]);
    expect(users.get('moon-stone')).toBeUndefined();
  });

  it('still checks the other conditions', () => {
    const users = itemUsers(ctx({}, 22), dex(caught(440, { bondDays: 3 })));
    expect(users.get('oval-stone')).toEqual([{ pokemonId: 440, to: 113, ready: false }]);
  });
});
