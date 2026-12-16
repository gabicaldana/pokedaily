import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, type UserData } from './backup';
import { reviewBackup } from './backupReview';
import { bagFrom } from './bag';
import { coinBalance } from './coins';
import { discoveredEntries } from './collection';
import { excludedFromDraw } from './drawPool';
import { itemPool } from './items';
import {
  DAY_MISSION_HOURS,
  MISSION_PLACES,
  awayIds,
  fitsPlace,
  friendCandidates,
  memberBlock,
  missionBlock,
  missionCoins,
  missionEvent,
  missionPlace,
  newMission,
  rollMissionReward,
} from './missions';
import { POKEMON_TYPES, type CollectionEntry, type HistoryEntry, type Mission } from './models';
import { speciesIndex } from './speciesIndex';

const sea = missionPlace('sea')!;

const mission = (over: Partial<Mission> = {}): Mission => ({
  dateKey: '2026-12-10',
  slot: 1,
  place: 'sea',
  pokemonId: 7,
  startedAt: '2026-12-10T12:00:00.000Z',
  endsAt: '2026-12-10T17:00:00.000Z',
  ...over,
});

const received = (over: Partial<Mission> = {}, reward: Partial<Mission['reward']> = {}) =>
  mission({
    claimedAt: '2026-12-10T18:00:00.000Z',
    reward: { dateKey: '2026-12-10', coins: 2, item: null, friend: null, ...reward },
    ...over,
  });

const captured = (pokemonId: number): CollectionEntry => ({
  pokemonId,
  discoveredAt: '2026-12-01T12:00:00.000Z',
  captured: true,
  favorite: false,
});

const met = (dateKey: string, pokemonId: number): HistoryEntry => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T12:00:00.000Z`,
  late: false,
});

describe('mission places', () => {
  it('give every type somewhere to go, without the night or the rare scenes', () => {
    for (const type of POKEMON_TYPES) {
      expect(
        MISSION_PLACES.some((p) => p.types.includes(type)),
        type,
      ).toBe(true);
    }
    expect(MISSION_PLACES.map((p) => p.id)).not.toContain('night');
    expect(MISSION_PLACES.map((p) => p.id)).not.toContain('rare');
    expect(new Set(MISSION_PLACES.map((p) => p.id)).size).toBe(MISSION_PLACES.length);
  });

  it('take a Pokémon with one of their types', () => {
    expect(fitsPlace(sea, ['water'])).toBe(true);
    expect(fitsPlace(sea, ['fire', 'ice'])).toBe(true);
    expect(fitsPlace(sea, ['fire'])).toBe(false);
  });

  it('tell what happened there, always the same way', () => {
    const line = missionEvent(mission(), 'Squirtle');
    expect(line).toContain('Squirtle');
    expect(line).not.toContain('{n}');
    expect(missionEvent(mission(), 'Squirtle')).toBe(line);
  });
});

describe('sending missions', () => {
  it('one at a time, two a day', () => {
    expect(missionBlock([], '2026-12-10')).toBeNull();
    expect(missionBlock([mission()], '2026-12-10')).toBe('busy');
    expect(missionBlock([received()], '2026-12-10')).toBeNull();
    expect(missionBlock([received(), received({ slot: 2 })], '2026-12-10')).toBe('tired');
    // A new day, two more.
    expect(missionBlock([received(), received({ slot: 2 })], '2026-12-11')).toBeNull();
  });

  it('only captured Pokémon of the place, never the companion', () => {
    const collection = { 7: captured(7), 4: captured(4) };
    expect(memberBlock(sea, 7, ['water'], collection, null)).toBeNull();
    expect(memberBlock(sea, 7, ['water'], collection, 7)).toBe('companion');
    expect(memberBlock(sea, 4, ['fire'], collection, null)).toBe('type');
    expect(memberBlock(sea, 9, ['water'], collection, null)).toBe('not-captured');
  });

  it('take the next order of the day and come back five hours later', () => {
    const now = new Date('2026-12-10T19:00:00.000Z');
    const next = newMission([received()], '2026-12-10', 'sea', 7, now);
    expect(next.slot).toBe(2);
    expect(Date.parse(next.endsAt) - now.getTime()).toBe(DAY_MISSION_HOURS * 3_600_000);
    expect(newMission([received()], '2026-12-11', 'sea', 7, now).slot).toBe(1);
  });

  it('keep the Pokémon away until what it brought is opened', () => {
    expect(awayIds([mission()])).toEqual(new Set([7]));
    expect(awayIds([received()])).toEqual(new Set());
  });
});

describe('what a mission brings', () => {
  const candidates = friendCandidates(sea, speciesIndex, {}, new Set());

  it('friends are of the place, never met, never legendary or mythical', () => {
    expect(candidates.length).toBeGreaterThan(10);
    for (const s of candidates) {
      expect(fitsPlace(sea, s.types)).toBe(true);
      expect(s.legendary || s.mythical).toBe(false);
    }
    const ids = candidates.map((s) => s.id);
    expect(ids).toContain(7);
    const without = friendCandidates(sea, speciesIndex, { 7: captured(7) }, new Set([8]));
    expect(without.map((s) => s.id)).not.toContain(7);
    expect(without.map((s) => s.id)).not.toContain(8);
  });

  it('is the same for the same user and mission', () => {
    const a = rollMissionReward('misty', mission(), '2026-12-10', candidates);
    expect(rollMissionReward('misty', mission(), '2026-12-10', candidates)).toEqual(a);
    expect(a.dateKey).toBe('2026-12-10');
  });

  it('1 to 3 coins, an item of the place 30% of the time, a friend 5%', () => {
    const pool = itemPool(sea.types);
    const coins = new Set<number>();
    let items = 0;
    let friends = 0;
    const runs = 4000;
    for (let i = 0; i < runs; i++) {
      const r = rollMissionReward(`user-${i}`, mission(), '2026-12-10', candidates);
      coins.add(r.coins);
      if (r.item) {
        items++;
        expect(pool).toContain(r.item);
      }
      if (r.friend) {
        friends++;
        expect(candidates.some((s) => s.id === r.friend)).toBe(true);
      }
    }
    expect([...coins].sort()).toEqual([1, 2, 3]);
    expect(items / runs).toBeGreaterThan(0.26);
    expect(items / runs).toBeLessThan(0.34);
    expect(friends / runs).toBeGreaterThan(0.03);
    expect(friends / runs).toBeLessThan(0.07);
  });

  it('no friend when nobody is left to meet there', () => {
    for (let i = 0; i < 300; i++) {
      expect(rollMissionReward(`user-${i}`, mission(), '2026-12-10', []).friend).toBeNull();
    }
  });
});

describe('missions in the rest of the app', () => {
  const history = [met('2026-12-09', 7), met('2026-12-10', 4)];
  const back = received({}, { coins: 3, item: 'water-stone', friend: 120 });

  it('add their coins and items once received', () => {
    expect(coinBalance(history, [], [])).toBe(2);
    expect(coinBalance(history, [], [back, mission({ slot: 2 })])).toBe(5);
    expect(missionCoins([back], '2026-12-09')).toBe(0);
    expect(bagFrom(history, [], [], [back])).toEqual({ 'water-stone': 1 });
  });

  it('the friend leaves the daily draw from the day after it came', () => {
    expect(excludedFromDraw(history, [], '2026-12-10', [back]).has(120)).toBe(false);
    expect(excludedFromDraw(history, [], '2026-12-11', [back]).has(120)).toBe(true);
  });

  it('the friend is in the Pokédex even if it was a missed day before', () => {
    const missed: HistoryEntry = { dateKey: '2026-12-08', pokemonId: 120, revealedAt: null };
    const collection = {
      120: { ...captured(120), metOnMission: { dateKey: '2026-12-10', slot: 1 } },
    };
    expect(discoveredEntries([missed], collection).map((e) => e.pokemonId)).toEqual([120]);
  });
});

describe('missions in backups', () => {
  const data: UserData = {
    userId: 'misty',
    history: [met('2026-12-09', 7), met('2026-12-10', 4)],
    collection: {
      7: captured(7),
      4: captured(4),
      120: { ...captured(120), metOnMission: { dateKey: '2026-12-09', slot: 1 } },
    },
    companion: { pokemonId: null, lastBondDay: null },
    evolutions: [],
    purchases: [],
    missions: [
      received(
        { dateKey: '2026-12-09', claimedAt: '2026-12-09T18:00:00.000Z' },
        { dateKey: '2026-12-09', friend: 120, item: 'water-stone' },
      ),
      mission({ place: 'volcano', pokemonId: 4 }),
    ],
  };

  it('go through a copy unchanged', () => {
    const copy = parseBackup(JSON.stringify(createBackup(data)));
    expect(copy.missions).toEqual(data.missions);
    expect(copy.collection[120]?.metOnMission).toEqual({ dateKey: '2026-12-09', slot: 1 });
    expect(reviewBackup(copy, '2026-12-10').fixes).toEqual([]);
  });

  it('older copies have none', () => {
    const v5: Record<string, unknown> = { ...createBackup(data), version: 5 };
    delete v5.missions;
    expect(parseBackup(JSON.stringify(v5)).missions).toEqual([]);
  });

  it('reject damaged missions', () => {
    const bad = { ...createBackup(data), missions: [{ ...data.missions[1], claimedAt: 'x' }] };
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('missões');
  });

  it('fix what the rules forbid', () => {
    const { data: fixed, fixes } = reviewBackup(
      {
        ...data,
        collection: {
          7: captured(7),
          4: captured(4),
          25: { ...captured(25), metOnMission: { dateKey: '2026-12-01', slot: 1 } },
        },
        missions: [
          received({ dateKey: '2026-12-08', place: 'moon' }),
          received(
            { dateKey: '2026-12-09', claimedAt: '2026-12-09T18:00:00.000Z' },
            { dateKey: '2026-12-09', coins: 50, item: 'fire-stone', friend: 120 },
          ),
          received({ dateKey: '2026-12-09', slot: 2 }),
          received({ dateKey: '2026-12-09', slot: 3 }),
          mission({ dateKey: '2026-12-10', slot: 1 }),
          mission({ dateKey: '2026-12-10', slot: 2, place: 'volcano', pokemonId: 4 }),
          received({ dateKey: '2026-12-12' }),
        ],
      },
      '2026-12-10',
    );
    expect(fixes.map((f) => f.kind)).toEqual([
      'unknownMissionPlace',
      'missionRewardFixed',
      'futureMission',
      'tooManyMissions',
      'openMissionDropped',
      'orphanMetOnMission',
      'missionFriendRestored',
    ]);
    expect(fixed.missions.map((m) => `${m.dateKey}#${m.slot}`)).toEqual([
      '2026-12-09#1',
      '2026-12-09#2',
      '2026-12-10#2',
    ]);
    expect(fixed.missions[0]?.reward).toMatchObject({ coins: 3, item: null, friend: 120 });
    expect(fixed.collection[120]).toMatchObject({ captured: true, metOnMission: { slot: 1 } });
    expect(fixed.collection[25]?.metOnMission).toBeUndefined();
    expect(reviewBackup(fixed, '2026-12-10').fixes).toEqual([]);
  });

  it('a mission still out of the companion is cancelled', () => {
    const { data: fixed, fixes } = reviewBackup(
      { ...data, companion: { pokemonId: 4, lastBondDay: null } },
      '2026-12-10',
    );
    expect(fixes.map((f) => f.kind)).toEqual(['openMissionDropped']);
    expect(fixed.missions).toHaveLength(1);
  });
});
