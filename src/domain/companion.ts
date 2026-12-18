import { bagFrom } from './bag';
import {
  checkRequirement,
  evolutionsFrom,
  type Evolution,
  type EvolutionContext,
  type Requirement,
  type RequirementCheck,
} from './evolutionRules';
import { seenOnTime } from './history';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  Gift,
  HistoryEntry,
  Mission,
  Purchase,
  SpeciesIndexEntry,
} from './models';

export const NO_COMPANION: CompanionState = { pokemonId: null, lastBondDay: null };

/** The companion's collection row, if it is still captured (releasing it ends the bond). */
export function activeCompanion(
  state: CompanionState,
  collection: Readonly<Record<number, CollectionEntry>>,
): CollectionEntry | undefined {
  if (state.pokemonId === null) return undefined;
  const entry = collection[state.pokemonId];
  return entry?.captured ? entry : undefined;
}

export interface BondDay {
  state: CompanionState;
  entry: CollectionEntry;
}

/**
 * The bond day `dateKey` gives, if any: the companion gets +1 when that day's Pokémon was
 * revealed on time and the day hasn't counted yet for anyone. It is checked on revealing
 * and on choosing a companion, so a companion picked after the reveal still gets the day.
 * Days only move forward: an older day never counts after a newer one did.
 */
export function bondDayFor(
  state: CompanionState,
  collection: Readonly<Record<number, CollectionEntry>>,
  day: HistoryEntry | undefined,
  dateKey: string,
): BondDay | null {
  const companion = activeCompanion(state, collection);
  if (!companion || !day || day.dateKey !== dateKey || !seenOnTime(day)) return null;
  // Extra reveals (domain/extraDraws) give no bond day.
  if (day.extra !== undefined) return null;
  if (state.lastBondDay !== null && state.lastBondDay >= dateKey) return null;
  return {
    state: { ...state, lastBondDay: dateKey },
    entry: { ...companion, bondDays: (companion.bondDays ?? 0) + 1 },
  };
}

/** What the evolution rules are checked against, for one captured Pokémon. */
export function evolutionContext(
  entry: CollectionEntry,
  history: readonly HistoryEntry[],
  collection: Readonly<Record<number, CollectionEntry>>,
  lookup: (id: number) => Pick<SpeciesIndexEntry, 'types'> | undefined,
  hour: number,
  evolutions: readonly EvolutionEvent[] = [],
  purchases: readonly Purchase[] = [],
  missions: readonly Mission[] = [],
  gifts: readonly Gift[] = [],
): EvolutionContext {
  const owned = new Set<number>();
  const ownedTypes = new Set<string>();
  for (const c of Object.values(collection)) {
    if (!c.captured) continue;
    owned.add(c.pokemonId);
    for (const t of lookup(c.pokemonId)?.types ?? []) ownedTypes.add(t);
  }
  return {
    bondDays: entry.bondDays ?? 0,
    bag: bagFrom(history, evolutions, purchases, missions, gifts),
    gender: entry.gender,
    hour,
    owned,
    ownedTypes,
  };
}

/** How close one evolution is, through its most promising requirement. */
export interface EvolutionPath {
  evolution: Evolution;
  requirement: Requirement;
  checks: RequirementCheck[];
  /** Bond days still missing (0 when enough, or none needed). */
  daysLeft: number;
  ready: boolean;
}

function pathFor(evolution: Evolution, req: Requirement, ctx: EvolutionContext): EvolutionPath {
  const checks = checkRequirement(req, ctx);
  return {
    evolution,
    requirement: req,
    checks,
    daysLeft: Math.max(0, req.days - ctx.bondDays),
    ready: checks.every((c) => c.ok),
  };
}

/**
 * Ready first, then fewer unmet conditions besides days, then fewer days missing; on a
 * tie, the way that spends no item (evolving never uses up an item it doesn't need).
 */
export function compare(a: EvolutionPath, b: EvolutionPath): number {
  const unmet = (p: EvolutionPath) => p.checks.filter((c) => !c.ok && c.kind !== 'days').length;
  const spends = (p: EvolutionPath) => Number(p.requirement.item !== undefined);
  return (
    Number(b.ready) - Number(a.ready) ||
    unmet(a) - unmet(b) ||
    a.daysLeft - b.daysLeft ||
    spends(a) - spends(b)
  );
}

/**
 * The most promising way of one evolution for this individual, or undefined when every
 * way needs the other gender.
 */
export function bestPath(evolution: Evolution, ctx: EvolutionContext): EvolutionPath | undefined {
  return evolution.requirements
    .filter((r) => !r.gender || r.gender === ctx.gender)
    .map((r) => pathFor(evolution, r, ctx))
    .sort(compare)[0];
}

/**
 * Every evolution this Pokémon can still reach, closest first. Ways that need the
 * other gender are left out: they can never be met by this individual.
 */
export function evolutionPaths(pokemonId: number, ctx: EvolutionContext): EvolutionPath[] {
  const paths: EvolutionPath[] = [];
  for (const evolution of evolutionsFrom(pokemonId)) {
    const path = bestPath(evolution, ctx);
    if (path) paths.push(path);
  }
  return paths.sort(compare);
}
