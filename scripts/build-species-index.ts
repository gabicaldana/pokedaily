/**
 * Generates src/data/species-index.json: a compact index of every Pokémon species
 * with the data needed for weighted daily selection and offline search/filtering.
 *
 * Usage: npm run build:index
 * Responses are cached in .cache/pokeapi so re-runs are fast and polite to the API.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { API, getJson, mapLimit, type NamedResource } from './lib/pokeapi';

const OUTPUT = path.resolve('src/data/species-index.json');
const CONCURRENCY = 8;

interface SpeciesResponse {
  id: number;
  name: string;
  capture_rate: number;
  gender_rate: number;
  is_legendary: boolean;
  is_mythical: boolean;
  generation: NamedResource;
  varieties: { is_default: boolean; pokemon: NamedResource }[];
}

interface PokemonResponse {
  types: { slot: number; type: NamedResource }[];
}

interface IndexEntry {
  id: number;
  name: string;
  captureRate: number;
  /** Chance of being female in eighths; -1 means genderless. */
  genderRate: number;
  legendary: boolean;
  mythical: boolean;
  generation: number;
  types: string[];
}

const ROMAN: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
};

async function main() {
  console.log('Fetching species list...');
  const list = await getJson<{ results: NamedResource[] }>(`${API}/pokemon-species?limit=2000`);
  console.log(`Found ${list.results.length} species. Fetching details...`);

  const entries = await mapLimit(list.results, CONCURRENCY, async (res): Promise<IndexEntry> => {
    const species = await getJson<SpeciesResponse>(res.url);
    const defaultVariety =
      species.varieties.find((v) => v.is_default)?.pokemon ?? species.varieties[0]?.pokemon;
    if (!defaultVariety) throw new Error(`No variety for species ${species.name}`);
    const pokemon = await getJson<PokemonResponse>(defaultVariety.url);
    const genRoman = species.generation.name.replace('generation-', '');
    return {
      id: species.id,
      name: species.name,
      captureRate: species.capture_rate,
      genderRate: species.gender_rate,
      legendary: species.is_legendary,
      mythical: species.is_mythical,
      generation: ROMAN[genRoman] ?? 0,
      types: [...pokemon.types].sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
    };
  });

  entries.sort((a, b) => a.id - b.id);
  const invalid = entries.filter((e) => e.captureRate <= 0 || e.types.length === 0);
  if (invalid.length)
    console.warn(
      'Entries with suspicious data:',
      invalid.map((e) => e.name),
    );

  await writeFile(OUTPUT, JSON.stringify(entries));
  console.log(`Wrote ${entries.length} entries to ${path.relative(process.cwd(), OUTPUT)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
