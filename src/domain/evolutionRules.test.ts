import { describe, expect, it } from 'vitest';
import {
  DAYS,
  checkRequirement,
  evolutionInto,
  evolutions,
  evolutionsFrom,
  isMet,
  levelDays,
  matchesTime,
  metRequirement,
  simplifyRequirements,
  toRequirement,
  type EvolutionContext,
} from './evolutionRules';
import { DROPPABLE_ITEMS } from './items';

const reqsOf = (from: number, to: number) =>
  evolutionsFrom(from).find((e) => e.to === to)?.requirements;

const ctx = (over: Partial<EvolutionContext> = {}): EvolutionContext => ({
  bondDays: 0,
  bag: {},
  hour: 12,
  owned: new Set(),
  ownedTypes: new Set(),
  ...over,
});

describe('levelDays', () => {
  it('turns levels into days as the companion', () => {
    expect(levelDays(7)).toBe(2);
    expect(levelDays(16)).toBe(3);
    expect(levelDays(36)).toBe(6);
    expect(levelDays(1)).toBe(1);
  });
});

describe('toRequirement', () => {
  it('maps the standard triggers', () => {
    expect(toRequirement({ trigger: 'level', level: 16 })).toEqual({ days: 3 });
    expect(toRequirement({ trigger: 'item', item: 'fire-stone' })).toEqual({
      days: 0,
      item: 'fire-stone',
    });
    expect(toRequirement({ trigger: 'trade', held: 'metal-coat' })).toEqual({
      days: DAYS.trade,
      item: 'metal-coat',
    });
    expect(toRequirement({ trigger: 'level', friendship: true, time: 'night' })).toEqual({
      days: DAYS.friendship,
      time: 'night',
    });
  });

  it('turns party and trade partners into species to have captured', () => {
    expect(toRequirement({ trigger: 'level', special: ['party:remoraid'] }).owns).toBe(223);
    expect(toRequirement({ trigger: 'trade', special: ['trade-for:shelmet'] }).owns).toBe(616);
    expect(toRequirement({ trigger: 'level', level: 32, special: ['party-type:dark'] })).toEqual({
      days: 6,
      ownsType: 'dark',
    });
  });

  it('gives unusual triggers a fixed number of days and ignores in-game details', () => {
    expect(toRequirement({ trigger: 'other', special: ['gimmighoul-coins'] }).days).toBe(
      DAYS.special,
    );
    expect(toRequirement({ trigger: 'other', special: ['shed'] }).days).toBe(levelDays(20));
    expect(toRequirement({ trigger: 'level', level: 30, special: ['upside-down'] })).toEqual({
      days: 5,
    });
    expect(toRequirement({ trigger: 'level', special: ['steps:1000'] }).days).toBe(DAYS.special);
  });
});

describe('simplifyRequirements', () => {
  it('drops the time when the same requirement works by day and by night', () => {
    expect(
      simplifyRequirements([
        { days: 5, time: 'day' },
        { days: 5, time: 'night' },
        { days: 5, time: 'dusk' },
      ]),
    ).toEqual([{ days: 5 }]);
    expect(simplifyRequirements([{ days: 5, time: 'night' }])).toEqual([
      { days: 5, time: 'night' },
    ]);
  });

  it('keeps only alternatives whose item can drop, when there is one', () => {
    expect(
      simplifyRequirements([
        { days: 0, item: 'berry-sweet' },
        { days: 0, item: 'strawberry-sweet' },
      ]),
    ).toEqual([{ days: 0, item: 'strawberry-sweet' }]);
    expect(simplifyRequirements([{ days: 0, item: 'nope' }])).toEqual([{ days: 0, item: 'nope' }]);
  });
});

describe('evolution data', () => {
  it('has every evolution, with Eevee branching eight ways', () => {
    expect(evolutions.length).toBe(484);
    expect(
      evolutionsFrom(133)
        .map((e) => e.to)
        .sort((a, b) => a - b),
    ).toEqual([134, 135, 136, 196, 197, 470, 471, 700]);
    expect(evolutionInto(26)?.from).toBe(25);
    expect(evolutionsFrom(26)).toEqual([]);
  });

  it('converts the well-known cases', () => {
    expect(reqsOf(1, 2)).toEqual([{ days: 3 }]); // Bulbasaur, level 16
    expect(reqsOf(133, 197)).toEqual([{ days: DAYS.friendship, time: 'night' }]); // Umbreon
    expect(reqsOf(281, 475)).toEqual([{ days: 0, item: 'dawn-stone', gender: 'male' }]); // Gallade
    expect(reqsOf(123, 212)).toEqual([{ days: DAYS.trade, item: 'metal-coat' }]); // Scizor
    expect(reqsOf(458, 226)).toEqual([{ days: DAYS.levelUp, owns: 223 }]); // Mantine
    expect(reqsOf(744, 745)).toEqual([{ days: 5 }]); // Lycanroc: day or night
    expect(reqsOf(868, 869)).toEqual([{ days: 0, item: 'strawberry-sweet' }]); // Alcremie
  });

  it('can reach every evolution: each one has a requirement with no item or a droppable one', () => {
    const stuck = evolutions.filter(
      (e) => !e.requirements.some((r) => !r.item || DROPPABLE_ITEMS.includes(r.item)),
    );
    expect(stuck.map((e) => `${e.from}>${e.to}`)).toEqual([]);
  });
});

describe('matchesTime', () => {
  it('splits the day by the device clock', () => {
    expect(matchesTime('day', 6)).toBe(true);
    expect(matchesTime('day', 18)).toBe(false);
    expect(matchesTime('night', 23)).toBe(true);
    expect(matchesTime('night', 3)).toBe(true);
    expect(matchesTime('dusk', 17)).toBe(true);
    expect(matchesTime('dusk', 19)).toBe(false);
  });
});

describe('checkRequirement', () => {
  it('lists each condition and whether it is met', () => {
    const req = { days: 3, item: 'dawn-stone', time: 'night' as const, gender: 'male' as const };
    expect(checkRequirement(req, ctx({ bondDays: 3, hour: 22, gender: 'female' }))).toEqual([
      { kind: 'days', ok: true },
      { kind: 'item', ok: false },
      { kind: 'time', ok: true },
      { kind: 'gender', ok: false },
    ]);
    expect(
      isMet(req, ctx({ bondDays: 4, hour: 22, gender: 'male', bag: { 'dawn-stone': 1 } })),
    ).toBe(true);
  });

  it('checks captured species and types', () => {
    expect(isMet({ days: 0, owns: 223 }, ctx({ owned: new Set([223]) }))).toBe(true);
    expect(isMet({ days: 0, ownsType: 'dark' }, ctx({ ownedTypes: new Set(['fire']) }))).toBe(
      false,
    );
  });

  it('finds the first way that is met', () => {
    const eevee = evolutionsFrom(133).find((e) => e.to === 136)!; // Flareon
    expect(metRequirement(eevee, ctx())).toBeUndefined();
    expect(metRequirement(eevee, ctx({ bag: { 'fire-stone': 2 } }))).toEqual({
      days: 0,
      item: 'fire-stone',
    });
  });
});
