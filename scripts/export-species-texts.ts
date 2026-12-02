/**
 * Exports the English category ("genus") and latest Pokédex entry of every species,
 * so gaps in the official PT-BR texts can be translated (scripts/i18n/pt-chunk-*.json).
 * The final table is built by scripts/build-species-pt.ts (npm run i18n:build).
 *
 * Usage: npm run i18n:export   (requires `npm run build:index` to have populated .cache/)
 * Output: scripts/i18n/species-en.json  — [{ id, name, genus, flavor }]
 * Check:  npm run i18n:check   — reports missing/extra entries in the final table.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { cleanFlavorText } from '../src/lib/format';

const CACHE_DIR = path.resolve('.cache/pokeapi');
const INDEX = path.resolve('src/data/species-index.json');
const OUT_DIR = path.resolve('scripts/i18n');
const PT_FILE = path.resolve('src/data/i18n/species-pt-BR.json');

interface Species {
  genera: { genus: string; language: { name: string } }[];
  flavor_text_entries: { flavor_text: string; language: { name: string } }[];
}

const last = <T>(items: T[]): T | undefined => items[items.length - 1];

async function exportTexts() {
  const index = JSON.parse(await readFile(INDEX, 'utf8')) as { id: number; name: string }[];
  const rows = [];
  for (const { id, name } of index) {
    const file = path.join(CACHE_DIR, `_pokemon_species_${id}_.json`);
    if (!existsSync(file))
      throw new Error(`Missing cache for species ${id}; run npm run build:index`);
    const s = JSON.parse(await readFile(file, 'utf8')) as Species;
    const genus = last(s.genera.filter((g) => g.language.name === 'en'))?.genus ?? '';
    const flavorRaw =
      last(s.flavor_text_entries.filter((f) => f.language.name === 'en'))?.flavor_text ?? '';
    rows.push({ id, name, genus, flavor: cleanFlavorText(flavorRaw) });
  }
  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(path.join(OUT_DIR, 'species-en.json'), JSON.stringify(rows, null, 1));
  console.log(`Exported ${rows.length} species texts to scripts/i18n/species-en.json`);
}

async function check() {
  const en = JSON.parse(await readFile(path.join(OUT_DIR, 'species-en.json'), 'utf8')) as {
    id: number;
    genus: string;
    flavor: string;
  }[];
  const pt = JSON.parse(await readFile(PT_FILE, 'utf8')) as Record<
    string,
    { g: string; f: string }
  >;
  const missing = en.filter(
    (e) => !pt[e.id] || (e.genus && !pt[e.id]!.g) || (e.flavor && !pt[e.id]!.f),
  );
  const extra = Object.keys(pt).filter((id) => !en.some((e) => String(e.id) === id));
  console.log(`Translated: ${en.length - missing.length}/${en.length}`);
  if (missing.length) console.log('Missing ids:', missing.map((m) => m.id).join(', '));
  if (extra.length) console.log('Unknown ids:', extra.join(', '));
  if (missing.length || extra.length) process.exit(1);
}

const mode = process.argv.includes('--check') ? check : exportTexts;
mode().catch((err) => {
  console.error(err);
  process.exit(1);
});
