import { bestPath, compare, type EvolutionPath } from './companion';
import { evolutionsFrom, type Evolution, type EvolutionContext } from './evolutionRules';
import { captureSeed, rollGender } from './gender';
import { seenOnTime } from './history';
import { rollNature } from './natures';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  Gender,
  HistoryEntry,
  SpeciesIndexEntry,
} from './models';

/** One evolution of a captured Pokémon, as the Evolve screen shows it. */
export interface EvolveOption {
  evolution: Evolution;
  /** Its most promising way; absent when every way needs the other gender. */
  path?: EvolutionPath;
  /** The gender every way needs, when this individual can't have it. */
  onlyFor?: Gender;
  /** The new species is already captured: evolving is blocked until it is released. */
  targetCaptured: boolean;
  /** Every condition is met and nothing blocks it. */
  canEvolve: boolean;
}

const rank = (o: EvolveOption) => (!o.path ? 2 : o.targetCaptured ? 1 : 0);

/**
 * Every evolution of `pokemonId`: the reachable ones closest first, then the ones whose
 * new species is already captured, then the ones only the other gender can take.
 */
export function evolveOptions(
  pokemonId: number,
  ctx: EvolutionContext,
  collection: Readonly<Record<number, CollectionEntry>>,
): EvolveOption[] {
  return evolutionsFrom(pokemonId)
    .map((evolution): EvolveOption => {
      const path = bestPath(evolution, ctx);
      const targetCaptured = collection[evolution.to]?.captured === true;
      return {
        evolution,
        path,
        onlyFor: path ? undefined : evolution.requirements.find((r) => r.gender)?.gender,
        targetCaptured,
        canEvolve: !!path?.ready && !targetCaptured,
      };
    })
    .sort((a, b) => rank(a) - rank(b) || (a.path && b.path ? compare(a.path, b.path) : 0));
}

/** Why an evolution can't be done right now (shown as is to the user). */
export class EvolveError extends Error {
  override name = 'EvolveError';
}

export interface EvolveInput {
  userId: string;
  /** The Pokémon evolving: must be captured. */
  entry: CollectionEntry;
  to: number;
  dateKey: string;
  ctx: EvolutionContext;
  collection: Readonly<Record<number, CollectionEntry>>;
  companion: CompanionState;
  lookup: (id: number) => Pick<SpeciesIndexEntry, 'genderRate'> | undefined;
  /** For a new species that was never in the Pokédex. */
  now?: Date;
}

/** Everything evolving changes, written in one go (see AppStorage.saveEvolution). */
export interface EvolveOutcome {
  event: EvolutionEvent;
  /** The previous species (released, back in the draw) and the new one (captured). */
  entries: [previous: CollectionEntry, evolved: CollectionEntry];
  /** The companion, when the one evolving was it. */
  companion?: CompanionState;
}

/**
 * Gender of the new species: genderless and single-gender species have theirs; the
 * rest keep the gender of the Pokémon that evolved (rolled once if it had none).
 */
function evolvedGender(
  from: Gender | undefined,
  genderRate: number,
  seed: string,
): Gender | undefined {
  if (genderRate < 0) return undefined;
  if (genderRate === 0) return 'male';
  if (genderRate >= 8) return 'female';
  return from ?? rollGender(genderRate, seed);
}

/**
 * What evolving `entry` into `to` does. The new species is captured with zero bond
 * days and the date it came from, keeping the gender and nature where it can; if it was already in the Pokédex (discovered, not
 * captured), it keeps its discovery date and favourite. The previous species stays in
 * the Pokédex as discovered, without gender, nature or days, and goes back into the draw. The
 * item of the way used is spent (the event records it; the bag is derived).
 */
export function evolveOutcome(input: EvolveInput): EvolveOutcome {
  const { entry, to, dateKey, ctx, collection, companion } = input;
  if (!entry.captured) throw new EvolveError('Só Pokémon capturados podem evoluir.');

  const option = evolveOptions(entry.pokemonId, ctx, collection).find((o) => o.evolution.to === to);
  if (!option) throw new EvolveError('Este Pokémon não evolui nessa espécie.');
  if (option.targetCaptured) throw new EvolveError('Você já tem essa espécie capturada.');
  if (!option.canEvolve || !option.path) {
    throw new EvolveError('Ainda faltam condições para essa evolução.');
  }

  const item = option.path.requirement.item;
  const existing = collection[to];
  const species = input.lookup(to);
  const seed = captureSeed(input.userId, dateKey, to);
  const gender = evolvedGender(entry.gender, species?.genderRate ?? -1, seed);
  // The same individual: it keeps its nature (rolled once if it had none).
  const nature = entry.nature ?? rollNature(seed);

  const evolved: CollectionEntry = {
    pokemonId: to,
    discoveredAt: existing?.discoveredAt ?? (input.now ?? new Date()).toISOString(),
    captured: true,
    favorite: existing?.favorite ?? false,
    ...(gender ? { gender } : {}),
    nature,
    evolvedFrom: { pokemonId: entry.pokemonId, dateKey },
  };
  const previous: CollectionEntry = {
    pokemonId: entry.pokemonId,
    discoveredAt: entry.discoveredAt,
    captured: false,
    favorite: entry.favorite,
  };

  return {
    event: {
      dateKey,
      from: entry.pokemonId,
      to,
      ...(item ? { item } : {}),
      at: (input.now ?? new Date()).toISOString(),
    },
    entries: [previous, evolved],
    ...(companion.pokemonId === entry.pokemonId
      ? { companion: { ...companion, pokemonId: to } }
      : {}),
  };
}

/**
 * The evolution that keeps `pokemonId` from being captured again, if any: after evolving
 * it, a new one must first show up as the Pokémon of a later day and be revealed on time,
 * or as an extra reveal (domain/extraDraws) made after the evolution, on the same day.
 */
export function recaptureBlock(
  pokemonId: number,
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[],
): EvolutionEvent | undefined {
  let last: EvolutionEvent | undefined;
  for (const e of evolutions) {
    if (e.from === pokemonId && (!last || e.dateKey >= last.dateKey)) last = e;
  }
  if (!last) return undefined;
  const after = (h: HistoryEntry) =>
    h.dateKey > last.dateKey ||
    (h.dateKey === last.dateKey &&
      h.extra !== undefined &&
      last.at !== undefined &&
      h.revealedAt !== null &&
      h.revealedAt > last.at);
  const metAgain = history.some((h) => h.pokemonId === pokemonId && after(h) && seenOnTime(h));
  return metAgain ? undefined : last;
}
