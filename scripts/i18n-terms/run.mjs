/**
 * Builds src/data/i18n/{moves,abilities,items}-pt-BR.json: OFFICIAL Brazilian Portuguese
 * names for moves, abilities and evolution items, each tagged with its source ("s").
 *
 * Sources, most authoritative first (nothing is translated by us; missing names stay out
 * and the app shows the English name instead):
 *   go      Pokémon GO PT-BR text (datamine: sora10pls/holoholo-text, PokeMiners/pogo_assets)
 *   bulba*  Bulbapedia "In other languages" rows citing a game (optional: --bulba)
 *   tcgp    Pokémon TCG Pocket PT-BR attack names (TCGdex, MIT)
 *   tcgdex  Brazilian Pokémon TCG attack/trainer names (TCGdex, MIT), exact English match only
 * No main-series game has PT-BR text yet; "Pokémon Ventos e Ondas" (2027) will be the top source.
 *
 * Usage: npm run i18n:terms [-- --bulba] [-- --refresh]
 * Downloads go to .cache/i18n-terms (git-ignored); the TCGdex repo is a sparse clone.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = new Set(process.argv.slice(2));
const ROOT = path.resolve('.cache/i18n-terms');
const RAW = path.join(ROOT, 'raw');
const OUT = path.resolve('src/data/i18n');
const HERE = path.resolve('scripts/i18n-terms');
const UA = 'pokedaily-i18n-builder';

const POKEAPI_CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';
const DOWNLOADS = {
  'move-list.json': 'https://pokeapi.co/api/v2/move?limit=2000',
  'ability-list.json': 'https://pokeapi.co/api/v2/ability?limit=400',
  ...Object.fromEntries(
    [
      'moves',
      'move_names',
      'abilities',
      'ability_names',
      'items',
      'item_names',
      'item_categories',
      'pokemon_evolution',
      'languages',
    ].map((f) => [`csv/${f}.csv`, `${POKEAPI_CSV}/${f}.csv`]),
  ),
  'go-pt.json':
    'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Texts/Latest%20APK/JSON/i18n_brazilianportuguese.json',
  'go-en.json':
    'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Texts/Latest%20APK/JSON/i18n_english.json',
  // Fresher mirror of the GO text (weekly), same format; preferred by build.mjs.
  'holo-pt.json':
    'https://raw.githubusercontent.com/sora10pls/holoholo-text/main/Release/Brazilian%20Portuguese/pt-br_raw.json',
  'holo-en.json':
    'https://raw.githubusercontent.com/sora10pls/holoholo-text/main/Release/English/en-us_raw.json',
};

async function download() {
  mkdirSync(path.join(RAW, 'csv'), { recursive: true });
  for (const [file, url] of Object.entries(DOWNLOADS)) {
    const dest = path.join(RAW, file);
    if (existsSync(dest) && !args.has('--refresh')) continue;
    console.log(`↓ ${file}`);
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  }
  const tcgdex = path.join(RAW, 'tcgdex-src');
  const git = (...a) => execFileSync('git', a, { stdio: 'inherit' });
  if (!existsSync(path.join(tcgdex, '.git'))) {
    console.log('↓ TCGdex cards database (sparse clone)');
    git(
      'clone',
      '-q',
      '--depth',
      '1',
      '--filter=blob:none',
      '--sparse',
      'https://github.com/tcgdex/cards-database.git',
      tcgdex,
    );
    git('-C', tcgdex, 'sparse-checkout', 'set', 'data');
  } else if (args.has('--refresh')) {
    git('-C', tcgdex, 'pull', '-q');
  }
}

const step = (script) =>
  execFileSync(process.execPath, [path.join(HERE, script), ROOT], { stdio: 'inherit' });

await download();
step('base.mjs');
step('tcgdex-extract.mjs');
if (args.has('--bulba')) step('bulbapedia-fetch.mjs');
step('build.mjs');

mkdirSync(OUT, { recursive: true });
for (const set of ['moves', 'abilities', 'items']) {
  copyFileSync(path.join(ROOT, `${set}-pt-BR.json`), path.join(OUT, `${set}-pt-BR.json`));
  console.log(`✓ src/data/i18n/${set}-pt-BR.json`);
}
