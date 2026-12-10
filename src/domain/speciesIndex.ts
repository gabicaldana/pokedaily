import { formatPokemonName } from '@/lib/format';
import rawIndex from '@/data/species-index.json';
import type { SpeciesIndexEntry } from './models';

export const speciesIndex: readonly SpeciesIndexEntry[] = rawIndex as SpeciesIndexEntry[];

const byId = new Map(speciesIndex.map((e) => [e.id, e]));

export const getIndexEntry = (id: number): SpeciesIndexEntry | undefined => byId.get(id);
export const TOTAL_SPECIES = speciesIndex.length;

/** Display name of a species by number ("Mr. Mime"); the number itself if unknown. */
export const speciesName = (id: number): string => {
  const entry = byId.get(id);
  return entry ? formatPokemonName(entry.name) : String(id);
};
