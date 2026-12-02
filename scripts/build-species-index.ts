/**
 * Generates src/data/species-index.json: a compact index of every Pokémon species
 * with the data needed for weighted daily selection and offline search/filtering.
 *
 * Usage: npm run build:index
 * Responses are cached in .cache/pokeapi so re-runs are fast and polite to the API.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const API = 'https://pokeapi.co/api/v2';
const CACHE_DIR = path.resolve('.cache/pokeapi');
const OUTPUT = path.resolve('src/data/species-index.json');
const CONCURRENCY = 8;

interface NamedResource {
  name: string;
  url: string;
}

interface SpeciesResponse {
  id: number;
  name: string;
  capture_rate: number;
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

async function getJson<T>(url: string, attempt = 1): Promise<T> {
  const key = url.replace(API, '').replace(/[^a-z0-9]+/gi, '_') + '.json';
  const cacheFile = path.join(CACHE_DIR, key);
  if (existsSync(cacheFile)) {
    return JSON.parse(await readFile(cacheFile, 'utf8')) as T;
  }
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'pokedaily-index-builder' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const data = (await res.json()) as T;
    await writeFile(cacheFile, JSON.stringify(data));
    return data;
  } catch (err) {
    if (attempt >= 4) throw err;
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    return getJson<T>(url, attempt + 1);
  }
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i] as T);
      done++;
      if (done % 100 === 0) console.log(`  ${done}/${items.length}`);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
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
