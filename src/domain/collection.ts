import { formatPokemonName } from '@/lib/format';
import { seenOnTime } from './history';
import type {
  CollectionEntry,
  EvolutionEvent,
  HistoryEntry,
  PokemonType,
  SpeciesIndexEntry,
} from './models';

/**
 * Pokémon the user has actually met: revealed on their own day. Draws still hidden (or
 * only peeked at later, from the History) are saved in the collection at draw time, so
 * they must be left out here. Collection rows with no history at all are kept, and so
 * are both species of every evolution (the new one may have been drawn but never met)
 * and the Pokémon that came back from a mission.
 */
export function discoveredEntries(
  history: readonly HistoryEntry[],
  collection: Readonly<Record<number, CollectionEntry>>,
  evolutions: readonly EvolutionEvent[] = [],
): CollectionEntry[] {
  const met = new Set<number>();
  const drawn = new Set<number>();
  for (const h of history) {
    drawn.add(h.pokemonId);
    if (seenOnTime(h)) met.add(h.pokemonId);
  }
  for (const e of evolutions) met.add(e.from).add(e.to);
  return Object.values(collection).filter(
    (c) =>
      met.has(c.pokemonId) ||
      !drawn.has(c.pokemonId) ||
      c.evolvedFrom !== undefined ||
      c.metOnMission !== undefined ||
      c.gift !== undefined,
  );
}

export type DexView = 'discovered' | 'captured' | 'favorites' | 'all';
export type DexSort = 'number' | 'recent';

export interface DexSlot {
  species: SpeciesIndexEntry;
  displayName: string;
  /** Null for species not discovered yet (shown as "???" in the "all" view). */
  entry: CollectionEntry | null;
}

export interface DexFilter {
  view: DexView;
  query: string;
  type: PokemonType | null;
  sort: DexSort;
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** "25", "#025", "#0025" → 25; anything else → null. */
export function parseDexNumber(query: string): number | null {
  const m = /^#?0*(\d{1,4})$/.exec(query.trim());
  return m ? Number(m[1]) : null;
}

/**
 * Applies the Pokédex filters. Names of undiscovered species are never matched, so
 * searching can't spoil them; numbers always match.
 */
export function filterDex(
  index: readonly SpeciesIndexEntry[],
  discovered: readonly CollectionEntry[],
  filter: DexFilter,
): DexSlot[] {
  const byId = new Map(discovered.map((e) => [e.pokemonId, e]));
  const number = parseDexNumber(filter.query);
  const text = fold(filter.query);

  const source = filter.view === 'all' ? index : index.filter((s) => byId.has(s.id));

  const slots: DexSlot[] = [];
  for (const species of source) {
    const entry = byId.get(species.id) ?? null;
    if (filter.view === 'captured' && !entry?.captured) continue;
    if (filter.view === 'favorites' && !entry?.favorite) continue;
    const displayName = formatPokemonName(species.name);
    if (filter.type && !(entry && species.types.includes(filter.type))) continue;
    if (text) {
      const matchesNumber = number !== null && species.id === number;
      const matchesName = entry !== null && fold(displayName).includes(text);
      if (!matchesNumber && !matchesName) continue;
    }
    slots.push({ species, displayName, entry });
  }

  if (filter.sort === 'recent')
    slots.sort(
      (a, b) =>
        (b.entry?.discoveredAt ?? '').localeCompare(a.entry?.discoveredAt ?? '') ||
        a.species.id - b.species.id,
    );
  return slots;
}

export interface DexProgress {
  discovered: number;
  captured: number;
  favorites: number;
  total: number;
}

export function dexProgress(discovered: readonly CollectionEntry[], total: number): DexProgress {
  return {
    discovered: discovered.length,
    captured: discovered.filter((e) => e.captured).length,
    favorites: discovered.filter((e) => e.favorite).length,
    total,
  };
}
