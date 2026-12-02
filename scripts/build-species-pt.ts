/**
 * Builds src/data/i18n/species-pt-BR.json — PT-BR category ("g") and Pokédex text ("f")
 * for every species, preferring OFFICIAL Brazilian Portuguese text.
 *
 * Sources, in priority order:
 *  1. Official: Pokémon GO's PT-BR localization (datamined by PokeMiners/pogo_assets).
 *     Pokémon GO is officially localized in Brazil; keys pokemon_category_NNNN / pokemon_desc_NNNN.
 *  2. Fallback: PokéDaily's own translation of the latest English PokéAPI entry
 *     (scripts/i18n/pt-chunk-*.json), used only where the official text is missing
 *     (mostly recent Gen IX species not yet in GO).
 *
 * Each entry records its source in "s": "go" (official) or "pd" (PokéDaily translation).
 *
 * Usage: npm run i18n:build   (downloads the GO text file once into .cache/pogo/)
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const GO_URL =
  'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Texts/Latest%20APK/JSON/i18n_brazilianportuguese.json';
const GO_CACHE = path.resolve('.cache/pogo/i18n_brazilianportuguese.json');
const CHUNKS_DIR = path.resolve('scripts/i18n');
const INDEX = path.resolve('src/data/species-index.json');
const OUTPUT = path.resolve('src/data/i18n/species-pt-BR.json');

type Entry = { g: string; f: string; s: 'go' | 'pd' };

async function loadGoTexts(): Promise<Map<string, string>> {
  if (!existsSync(GO_CACHE)) {
    console.log('Downloading Pokémon GO PT-BR texts...');
    const res = await fetch(GO_URL, { headers: { 'User-Agent': 'pokedaily-i18n-builder' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${GO_URL}`);
    await mkdir(path.dirname(GO_CACHE), { recursive: true });
    await writeFile(GO_CACHE, await res.text());
  }
  const { data } = JSON.parse(await readFile(GO_CACHE, 'utf8')) as { data: string[] };
  const map = new Map<string, string>();
  for (let i = 0; i + 1 < data.length; i += 2) map.set(data[i]!, data[i + 1]!);
  return map;
}

async function loadFallback(): Promise<Record<string, { g: string; f: string }>> {
  const files = (await readdir(CHUNKS_DIR)).filter((f) => /^pt-chunk-\d+\.json$/.test(f));
  const merged: Record<string, { g: string; f: string }> = {};
  for (const file of files) {
    Object.assign(merged, JSON.parse(await readFile(path.join(CHUNKS_DIR, file), 'utf8')));
  }
  return merged;
}

/** Aligns our fallback wording with official terms used in Brazilian media. */
function officialTerms(text: string): string {
  return text.replace(/\bBerries\b/g, 'Frutas').replace(/\bBerry\b/g, 'Fruta');
}

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

async function main() {
  const index = JSON.parse(await readFile(INDEX, 'utf8')) as { id: number }[];
  const go = await loadGoTexts();
  const fallback = await loadFallback();

  const out: Record<string, Entry> = {};
  const usedFallback: number[] = [];
  for (const { id } of index) {
    const key = String(id).padStart(4, '0');
    const goCategory = go.get(`pokemon_category_${key}`);
    const goDesc = go.get(`pokemon_desc_${key}`);
    const fb = fallback[id];
    const g = goCategory ? clean(goCategory) : fb ? officialTerms(fb.g) : '';
    const f = goDesc ? clean(goDesc) : fb ? officialTerms(fb.f) : '';
    if (!g || !f) throw new Error(`No PT-BR text at all for species ${id}`);
    const s = goCategory && goDesc ? 'go' : 'pd';
    if (s === 'pd') usedFallback.push(id);
    out[id] = { g, f, s };
  }

  await mkdir(path.dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, JSON.stringify(out));
  console.log(
    `Wrote ${index.length} entries: ${index.length - usedFallback.length} official (Pokémon GO), ${usedFallback.length} PokéDaily translation.`,
  );
  console.log('Fallback ids:', usedFallback.join(', '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
