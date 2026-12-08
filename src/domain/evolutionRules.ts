import rawEvolutions from '@/data/evolutions.json';
import type { EvolutionRow, EvolutionWay } from './evolutionData';
import { DROPPABLE_ITEMS } from './items';
import { isPokemonType, type Gender, type PokemonType } from './models';
import { speciesIndex } from './speciesIndex';

/**
 * PokéDaily has no battles: the official requirements become days as the companion
 * (one per day the Pokémon of the day is revealed on time), items from the bag, the
 * device's clock, the Pokémon's gender and species already captured. Tune here.
 */
export const DAYS = {
  /** Level N takes ceil(N / perLevels) days: level 16 → 3, level 36 → 6. */
  perLevels: 6,
  /** Levelling up with no level (known move, held item, party...). */
  levelUp: 3,
  friendship: 5,
  trade: 3,
  /** Unusual triggers (Gimmighoul's coins, Annihilape's Rage Fist...). */
  special: 7,
} as const;

export type TimeOfDay = 'day' | 'night' | 'dusk';

/** What the app asks for one way of evolving. Absent fields don't apply. */
export interface Requirement {
  /** Days as the companion; 0 when an item alone is enough. */
  days: number;
  /** Spent from the bag. */
  item?: string;
  time?: TimeOfDay;
  gender?: Gender;
  /** Species that must be captured (Mantyke needs Remoraid, Karrablast needs Shelmet). */
  owns?: number;
  /** Some captured Pokémon of this type (Pancham needs a Dark type). */
  ownsType?: PokemonType;
}

export interface Evolution {
  from: number;
  to: number;
  /** Alternatives: meeting any one of them is enough. */
  requirements: Requirement[];
}

export const levelDays = (level: number) => Math.max(1, Math.ceil(level / DAYS.perLevels));

const idByName = new Map(speciesIndex.map((e) => [e.name, e.id]));

/** Converts one official way into the app's rules (see DAYS). */
export function toRequirement(way: EvolutionWay): Requirement {
  const special = way.special ?? [];
  const has = (code: string) => special.some((s) => s === code || s.startsWith(`${code}:`));
  const arg = (code: string) => special.find((s) => s.startsWith(`${code}:`))?.split(':')[1];

  let days: number;
  switch (way.trigger) {
    case 'level':
      days = way.level ? levelDays(way.level) : DAYS.levelUp;
      break;
    case 'item':
      days = 0;
      break;
    case 'trade':
      days = DAYS.trade;
      break;
    default:
      // Shedinja comes with Ninjask (level 20); Milcery spins with a sweet, like using an item.
      if (has('shed')) days = levelDays(20);
      else if (has('spin')) days = 0;
      else days = DAYS.special;
  }
  // Pawmo, Bramblin and Rellor: walk 1000 steps together.
  if (has('steps')) days = Math.max(days, DAYS.special);
  if (way.friendship) days = Math.max(days, DAYS.friendship);

  const req: Requirement = { days };
  const item = way.item ?? way.held;
  if (item) req.item = item;
  if (way.time) req.time = way.time;
  if (way.gender) req.gender = way.gender;
  const partner = arg('party') ?? arg('trade-for');
  if (partner && idByName.has(partner)) req.owns = idByName.get(partner);
  const partyType = arg('party-type');
  if (partyType && isPokemonType(partyType)) req.ownsType = partyType;
  // Ignored on purpose: known moves, stats (Tyrogue: the user picks the branch), rain,
  // upside-down, location, multiplayer, beauty.
  return req;
}

const withoutTime = (req: Requirement): Requirement => {
  const rest = { ...req };
  delete rest.time;
  return rest;
};

/**
 * Official ways → distinct requirements. The app has no forms, so the same requirement
 * by day and by night (Lycanroc, Alcremie: only the form changes) needs no time at all,
 * and alternatives needing an item that never drops are left out when another remains.
 */
export function simplifyRequirements(reqs: readonly Requirement[]): Requirement[] {
  const groups = new Map<string, Requirement[]>();
  for (const req of reqs) {
    const key = JSON.stringify(withoutTime(req));
    groups.set(key, [...(groups.get(key) ?? []), req]);
  }
  const out = new Map<string, Requirement>();
  for (const group of groups.values()) {
    const times = new Set(group.map((r) => r.time));
    const anyTime = times.has(undefined) || (times.has('day') && times.has('night'));
    for (const req of anyTime ? [withoutTime(group[0]!)] : group) out.set(JSON.stringify(req), req);
  }
  const all = [...out.values()];
  const reachable = all.filter((r) => !r.item || DROPPABLE_ITEMS.includes(r.item));
  return reachable.length ? reachable : all;
}

function toEvolution(row: EvolutionRow): Evolution {
  return {
    from: row.from,
    to: row.to,
    requirements: simplifyRequirements(row.ways.map(toRequirement)),
  };
}

/** Every evolution, regional-only ones included (the app has no forms). */
export const evolutions: readonly Evolution[] = (rawEvolutions as EvolutionRow[]).map(toEvolution);

const byFrom = new Map<number, Evolution[]>();
const byTo = new Map<number, Evolution>();
for (const evo of evolutions) {
  byFrom.set(evo.from, [...(byFrom.get(evo.from) ?? []), evo]);
  byTo.set(evo.to, evo);
}

/** What this species can evolve into (several for branches like Eevee). */
export const evolutionsFrom = (id: number): readonly Evolution[] => byFrom.get(id) ?? [];

/** The evolution that produces this species, if any. */
export const evolutionInto = (id: number): Evolution | undefined => byTo.get(id);

/** Device clock → time of day. Dusk overlaps the end of the day. */
export function matchesTime(time: TimeOfDay, hour: number): boolean {
  switch (time) {
    case 'day':
      return hour >= 6 && hour < 18;
    case 'night':
      return hour >= 18 || hour < 6;
    case 'dusk':
      return hour >= 17 && hour < 19;
  }
}

/** Everything a requirement is checked against. */
export interface EvolutionContext {
  bondDays: number;
  bag: Readonly<Record<string, number>>;
  gender?: Gender;
  /** Local hour, 0–23. */
  hour: number;
  /** Species currently captured. */
  owned: ReadonlySet<number>;
  /** Types of the captured species. */
  ownedTypes: ReadonlySet<string>;
}

export type CheckKind = 'days' | 'item' | 'time' | 'gender' | 'owns' | 'ownsType';

export interface RequirementCheck {
  kind: CheckKind;
  ok: boolean;
}

/** One check per condition of `req`, in display order. */
export function checkRequirement(req: Requirement, ctx: EvolutionContext): RequirementCheck[] {
  const checks: RequirementCheck[] = [];
  if (req.days > 0) checks.push({ kind: 'days', ok: ctx.bondDays >= req.days });
  if (req.item) checks.push({ kind: 'item', ok: (ctx.bag[req.item] ?? 0) > 0 });
  if (req.time) checks.push({ kind: 'time', ok: matchesTime(req.time, ctx.hour) });
  if (req.gender) checks.push({ kind: 'gender', ok: ctx.gender === req.gender });
  if (req.owns !== undefined) checks.push({ kind: 'owns', ok: ctx.owned.has(req.owns) });
  if (req.ownsType) checks.push({ kind: 'ownsType', ok: ctx.ownedTypes.has(req.ownsType) });
  return checks;
}

export const isMet = (req: Requirement, ctx: EvolutionContext) =>
  checkRequirement(req, ctx).every((c) => c.ok);

/** The first requirement of `evo` that is met right now, if any. */
export const metRequirement = (evo: Evolution, ctx: EvolutionContext): Requirement | undefined =>
  evo.requirements.find((r) => isMet(r, ctx));
