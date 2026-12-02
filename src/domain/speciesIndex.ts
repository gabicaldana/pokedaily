import rawIndex from '@/data/species-index.json';
import type { SpeciesIndexEntry } from './models';

export const speciesIndex: readonly SpeciesIndexEntry[] = rawIndex as SpeciesIndexEntry[];

const byId = new Map(speciesIndex.map((e) => [e.id, e]));

export const getIndexEntry = (id: number): SpeciesIndexEntry | undefined => byId.get(id);
export const TOTAL_SPECIES = speciesIndex.length;
