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
  NIGHT_MISSION_HOURS,
  NIGHT_PLACE,
  NIGHT_SLOT,
  NOCTURNAL_SPECIES,
  awayIds,
  fitsPlace,
  friendCandidates,
  memberBlock,
  missionBlock,
  missionCoins,
  missionEvent,
  missionPlace,
  newMission,
  nightBlock,
  nightKeyAt,
  rollMissionReward,
} from './missions';
import { POKEMON_TYPES, type CollectionEntry, type HistoryEntry, type Mission } from './models';
import { getIndexEntry, speciesIndex } from './speciesIndex';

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
    expect(fitsPlace(sea, ['fire', 'water'])).toBe(true);
    expect(fitsPlace(sea, ['fire'])).toBe(false);
  });

  it('keep the snow for Ice and the sea for Water', () => {
    const snow = missionPlace('snow')!;
    expect(fitsPlace(snow, ['water'])).toBe(false);
    expect(fitsPlace(snow, ['water', 'ice'])).toBe(true);
    expect(fitsPlace(sea, ['ice'])).toBe(false);
  });

  it('tell what happened there, always the same way', () => {
    const line = missionEvent(mission(), 'Squirtle');
    expect(line).toContain('Squirtle');
    expect(line).not.toContain('{n}');
    expect(missionEvent(mission(), 'Squirtle')).toBe(line);
  });
});

describe('sending missions', () => {
  it('one day mission at a time, with no cap on the day', () => {
    expect(missionBlock([])).toBeNull();
    expect(missionBlock([mission()])).toBe('busy');
    expect(missionBlock([received()])).toBeNull();
    const many = [1, 2, 3, 4].map((slot) => received({ slot, pokemonId: slot }));
    expect(missionBlock(many)).toBeNull();
    // A night mission out doesn't hold the day ones.
    expect(missionBlock([mission({ place: 'night', slot: NIGHT_SLOT })])).toBeNull();
  });

  it('only captured Pokémon of the place, never the companion nor one away', () => {
    const collection = { 7: captured(7), 4: captured(4) };
    const day = '2026-12-10';
    expect(memberBlock(sea, 7, ['water'], collection, null, [], day)).toBeNull();
    expect(memberBlock(sea, 7, ['water'], collection, 7, [], day)).toBe('companion');
    expect(memberBlock(sea, 4, ['fire'], collection, null, [], day)).toBe('type');
    expect(memberBlock(sea, 9, ['water'], collection, null, [], day)).toBe('not-captured');
    const night = mission({ place: 'night', slot: NIGHT_SLOT });
    expect(memberBlock(sea, 7, ['water'], collection, null, [night], day)).toBe('away');
  });

  it('each Pokémon goes on one day mission a day', () => {
    const collection = { 7: captured(7) };
    const went = [received()];
    expect(memberBlock(sea, 7, ['water'], collection, null, went, '2026-12-10')).toBe('tired');
    expect(memberBlock(sea, 7, ['water'], collection, null, went, '2026-12-11')).toBeNull();
    // A night mission doesn't tire it for the day.
    const night = [received({ place: 'night', slot: NIGHT_SLOT })];
    expect(memberBlock(sea, 7, ['water'], collection, null, night, '2026-12-10')).toBeNull();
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

describe('night missions', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

  it('belong to the night that began at 20h, sent until 4h', () => {
    expect(nightKeyAt(at(10, 19, 59))).toBeNull();
    expect(nightKeyAt(at(10, 20))).toBe('2026-12-10');
    expect(nightKeyAt(at(10, 23, 59))).toBe('2026-12-10');
    expect(nightKeyAt(at(11, 0))).toBe('2026-12-10');
    expect(nightKeyAt(at(11, 3, 59))).toBe('2026-12-10');
    expect(nightKeyAt(at(11, 4))).toBeNull();
    expect(nightKeyAt(new Date(2027, 0, 1, 1))).toBe('2026-12-31');
  });

  it('one a night, outside the day missions', () => {
    const night = mission({ place: 'night', slot: NIGHT_SLOT });
    expect(nightBlock([], null)).toBe('closed');
    expect(nightBlock([], '2026-12-10')).toBeNull();
    expect(nightBlock([mission()], '2026-12-10')).toBeNull();
    expect(nightBlock([night], '2026-12-10')).toBe('busy');
    const back = received({ place: 'night', slot: NIGHT_SLOT });
    expect(nightBlock([back], '2026-12-10')).toBe('done');
    expect(nightBlock([back], '2026-12-11')).toBeNull();
  });

  it('take Ghost, Dark and the night list, and come back eight hours later', () => {
    const collection = { 94: captured(94), 163: captured(163), 25: captured(25) };
    const block = (id: number) =>
      memberBlock(NIGHT_PLACE, id, getIndexEntry(id)!.types, collection, null, [], '2026-12-10');
    expect(block(94)).toBeNull();
    expect(block(163)).toBeNull();
    expect(block(25)).toBe('type');
    const now = at(10, 21);
    const sent = newMission([received()], '2026-12-10', 'night', 94, now);
    expect(sent.slot).toBe(NIGHT_SLOT);
    expect(Date.parse(sent.endsAt) - now.getTime()).toBe(NIGHT_MISSION_HOURS * 3_600_000);
  });

  it('list whole lines of real species, none legendary', () => {
    const names = [...NOCTURNAL_SPECIES].map((id) => getIndexEntry(id)?.name);
    for (const name of ['hoothoot', 'noctowl', 'zubat', 'crobat', 'clefairy', 'musharna']) {
      expect(names).toContain(name);
    }
    for (const name of ['meowth', 'oddish', 'lombre', 'finneon', 'lumineon', 'wobbuffet']) {
      expect(names).toContain(name);
    }
    expect(NOCTURNAL_SPECIES.size).toBe(53);
    for (const id of NOCTURNAL_SPECIES) {
      const s = getIndexEntry(id);
      expect(s, String(id)).toBeDefined();
      expect(s!.legendary || s!.mythical).toBe(false);
    }
  });

  it('bring a night item 40% of the time and a friend of the night', () => {
    const candidates = friendCandidates(NIGHT_PLACE, speciesIndex, {}, new Set());
    const ids = new Set(candidates.map((s) => s.id));
    expect(ids.has(163)).toBe(true);
    expect(ids.has(94)).toBe(true);
    expect(ids.has(25)).toBe(false);
    const night = mission({ place: 'night', slot: NIGHT_SLOT });
    let items = 0;
    const runs = 4000;
    for (let i = 0; i < runs; i++) {
      const r = rollMissionReward(`user-${i}`, night, '2026-12-11', candidates);
      if (r.item) {
        items++;
        expect(NIGHT_PLACE.items).toContain(r.item);
      }
      if (r.friend) expect(ids.has(r.friend)).toBe(true);
    }
    expect(items / runs).toBeGreaterThan(0.36);
    expect(items / runs).toBeLessThan(0.44);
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
    gifts: [],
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
          received({ dateKey: '2026-12-09', slot: 2, pokemonId: 4 }),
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
      'repeatedMission',
      'futureMission',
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

  it('keep a night mission and a day mission out together, never the same Pokémon', () => {
    const evening = new Date(2026, 11, 9, 22).toISOString();
    const night = mission({
      dateKey: '2026-12-09',
      slot: NIGHT_SLOT,
      place: 'night',
      pokemonId: 4,
      startedAt: evening,
      endsAt: evening,
    });
    const day = mission({ dateKey: '2026-12-10', slot: 1, pokemonId: 7 });
    const both = {
      ...data,
      collection: { 7: captured(7), 4: captured(4) },
      missions: [night, day],
    };
    expect(reviewBackup(both, '2026-12-10').fixes).toEqual([]);
    const same = { ...both, missions: [night, { ...day, pokemonId: 4 }] };
    const { data: fixed, fixes } = reviewBackup(same, '2026-12-10');
    expect(fixes.map((f) => f.kind)).toEqual(['openMissionDropped']);
    expect(fixed.missions).toEqual([night]);
  });

  it('remove night missions sent by day or with a day order', () => {
    const noon = new Date(2026, 11, 9, 12).toISOString();
    const evening = new Date(2026, 11, 9, 22).toISOString();
    const { data: fixed, fixes } = reviewBackup(
      {
        ...data,
        missions: [
          received({ dateKey: '2026-12-08', slot: NIGHT_SLOT, place: 'night', startedAt: noon }),
          received({ dateKey: '2026-12-09', slot: 1, place: 'night', startedAt: evening }),
          received({ dateKey: '2026-12-09', slot: NIGHT_SLOT, place: 'sea' }),
        ],
      },
      '2026-12-10',
    );
    expect(fixes.map((f) => f.kind)).toEqual([
      'invalidMission',
      'invalidMission',
      'invalidMission',
      'orphanMetOnMission',
    ]);
    expect(fixed.missions).toEqual([]);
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
