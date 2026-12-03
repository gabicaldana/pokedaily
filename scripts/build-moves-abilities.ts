/**
 * Generates static data for the detail page, so it never needs one request per move:
 *
 *  - src/data/moves.json      { [move]: [englishName, type, class, power, accuracy, pp] }
 *                             class: 0 physical, 1 special, 2 status
 *  - src/data/abilities.json  { [ability]: [englishName, englishDescription] }
 *
 * PT-BR names live separately in src/data/i18n/ (see scripts/build-terms-pt.ts).
 *
 * Usage: npm run build:moves   (responses cached in .cache/pokeapi)
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { API, cleanText, getJson, mapLimit, type NamedResource } from './lib/pokeapi';

const CONCURRENCY = 8;
const MOVES_OUT = path.resolve('src/data/moves.json');
const ABILITIES_OUT = path.resolve('src/data/abilities.json');

interface Named {
  name: string;
  language: NamedResource;
}

interface MoveResponse {
  name: string;
  type: NamedResource;
  damage_class: NamedResource | null;
  power: number | null;
  accuracy: number | null;
  pp: number | null;
  names: Named[];
}

interface AbilityResponse {
  name: string;
  is_main_series: boolean;
  names: Named[];
  flavor_text_entries: { flavor_text: string; language: NamedResource }[];
  effect_entries: { short_effect: string; language: NamedResource }[];
}

/** Known PokéAPI data errors (latest in-game text copied from another ability). */
const ABILITY_TEXT_FIXES: Record<string, string> = {
  'queenly-majesty':
    'Its majesty pressures the opposing Pokémon, making it unable to use priority moves against the Pokémon or its allies.',
};

const CLASSES = ['physical', 'special', 'status'];

const english = (names: Named[], fallback: string) =>
  names.find((n) => n.language.name === 'en')?.name ?? fallback;

async function buildMoves() {
  const list = await getJson<{ results: NamedResource[] }>(`${API}/move?limit=2000`);
  console.log(`Moves: ${list.results.length}`);
  const moves = await mapLimit(list.results, CONCURRENCY, (r) => getJson<MoveResponse>(r.url));
  const out: Record<string, [string, string, number, number | null, number | null, number | null]> =
    {};
  for (const m of moves) {
    // Shadow moves (Colosseum/XD) have no damage class and never appear in learnsets we show.
    if (m.type.name === 'shadow') continue;
    out[m.name] = [
      english(m.names, m.name),
      m.type.name,
      Math.max(0, CLASSES.indexOf(m.damage_class?.name ?? 'status')),
      m.power,
      m.accuracy,
      m.pp,
    ];
  }
  await writeFile(MOVES_OUT, JSON.stringify(out));
  console.log(`Wrote ${Object.keys(out).length} moves`);
}

async function buildAbilities() {
  const list = await getJson<{ results: NamedResource[] }>(`${API}/ability?limit=2000`);
  console.log(`Abilities: ${list.results.length}`);
  const abilities = await mapLimit(list.results, CONCURRENCY, (r) =>
    getJson<AbilityResponse>(r.url),
  );
  const out: Record<string, [string, string]> = {};
  for (const a of abilities) {
    if (!a.is_main_series) continue;
    // Latest in-game text first; the encyclopedic short effect is the fallback.
    const flavor = a.flavor_text_entries
      .filter((f) => f.language.name === 'en')
      .at(-1)?.flavor_text;
    const effect = a.effect_entries.find((e) => e.language.name === 'en')?.short_effect;
    out[a.name] = [
      english(a.names, a.name),
      ABILITY_TEXT_FIXES[a.name] ?? cleanText(flavor ?? effect ?? ''),
    ];
  }
  await writeFile(ABILITIES_OUT, JSON.stringify(out));
  console.log(`Wrote ${Object.keys(out).length} abilities`);
}

async function main() {
  await buildMoves();
  await buildAbilities();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
