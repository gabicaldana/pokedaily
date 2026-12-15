import { checkRequirement, evolutionsFrom, type EvolutionContext } from './evolutionRules';
import type { CollectionEntry } from './models';

/** A captured Pokémon that can spend an item on one of its evolutions. */
export interface BagUser {
  pokemonId: number;
  /** The species it would become. */
  to: number;
  /** Every other condition of that way is met too: it can evolve right now. */
  ready: boolean;
}

/** One item in the bag, as the Bag screen lists it. */
export interface BagEntry {
  item: string;
  count: number;
  /** Ready first, then by National Dex number. */
  users: BagUser[];
}

/**
 * Who could spend each item, held or not: the captured Pokémon with a way of evolving that
 * uses it. A way counts only if this individual can take it (not the other gender's) and
 * its new species is not already captured. `ready` says whether every other condition
 * of that way is met too, so holding the item would let it evolve right now.
 * `ctx` holds what every Pokémon shares (bag, hour, owned species); bond days and gender
 * come from each entry.
 */
export function itemUsers(
  ctx: EvolutionContext,
  collection: Readonly<Record<number, CollectionEntry>>,
): Map<string, BagUser[]> {
  const users = new Map<string, BagUser[]>();
  for (const entry of Object.values(collection)) {
    if (!entry.captured) continue;
    const own: EvolutionContext = { ...ctx, bondDays: entry.bondDays ?? 0, gender: entry.gender };
    for (const evolution of evolutionsFrom(entry.pokemonId)) {
      if (collection[evolution.to]?.captured) continue;
      // The same item can appear in two ways (e.g. one per time of day): keep the best.
      const byItem = new Map<string, boolean>();
      for (const req of evolution.requirements) {
        if (!req.item) continue;
        if (req.gender && req.gender !== entry.gender) continue;
        const holding = {
          ...own,
          bag: { ...own.bag, [req.item]: Math.max(1, own.bag[req.item] ?? 0) },
        };
        const ready = checkRequirement(req, holding).every((c) => c.ok);
        byItem.set(req.item, ready || (byItem.get(req.item) ?? false));
      }
      for (const [item, ready] of byItem) {
        const list = users.get(item) ?? [];
        list.push({ pokemonId: entry.pokemonId, to: evolution.to, ready });
        users.set(item, list);
      }
    }
  }
  for (const list of users.values()) {
    list.sort(
      (a, b) => Number(b.ready) - Number(a.ready) || a.pokemonId - b.pokemonId || a.to - b.to,
    );
  }
  return users;
}

/** The bag item by item, with who can use each one (see itemUsers). */
export function bagEntries(
  ctx: EvolutionContext,
  collection: Readonly<Record<number, CollectionEntry>>,
): BagEntry[] {
  const users = itemUsers(ctx, collection);
  return Object.entries(ctx.bag)
    .filter(([, count]) => count > 0)
    .map(([item, count]) => ({ item, count, users: users.get(item) ?? [] }));
}
