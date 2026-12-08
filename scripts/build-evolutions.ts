/**
 * Generates the static evolution data used by the companion/evolution feature:
 *
 *  - src/data/evolutions.json        [{ from, to, ways }] one row per evolution (species ids)
 *  - src/data/evolution-items.json   { [item]: { en, sprite } } every item an evolution uses
 *
 * `ways` keeps the official requirements, normalized and per species (the app has no
 * forms): one row per distinct way, without per-game duplicates. Turning them into the
 * app's own rules (days as companion, items in the bag...) is done in src/domain, so the
 * numbers can be tuned without regenerating this file.
 *
 * Usage: npm run build:evolutions   (responses cached in .cache/pokeapi)
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { API, getJson, idOf, mapLimit, type NamedResource } from './lib/pokeapi';

const CONCURRENCY = 8;
const EVOLUTIONS_OUT = path.resolve('src/data/evolutions.json');
const ITEMS_OUT = path.resolve('src/data/evolution-items.json');

interface SpeciesResponse {
  id: number;
  name: string;
  evolution_chain: { url: string } | null;
  varieties: { is_default: boolean; pokemon: NamedResource }[];
}

type Res = NamedResource | null;

interface Detail {
  trigger: NamedResource;
  is_default?: boolean;
  min_level: number | null;
  item: Res;
  held_item: Res;
  known_move: Res;
  known_move_type: Res;
  min_happiness: number | null;
  min_affection: number | null;
  min_beauty: number | null;
  time_of_day: string;
  gender: number | null;
  location: Res;
  needs_overworld_rain: boolean;
  turn_upside_down: boolean;
  party_species: Res;
  party_type: Res;
  trade_species: Res;
  relative_physical_stats: number | null;
  used_move?: Res;
  min_move_count?: number | null;
  min_steps?: number | null;
  min_damage_taken?: number | null;
  needs_multiplayer?: boolean;
  required_pokemon_form?: Res;
}

interface ChainLink {
  species: NamedResource;
  evolution_details: Detail[];
  evolves_to: ChainLink[];
}

interface ItemResponse {
  name: string;
  names: { name: string; language: NamedResource }[];
  sprites: { default: string | null };
}

/** Normalized official requirement. Absent fields don't apply. */
export interface EvolutionWay {
  /** level: levelling up (any level, or `level`+); item: using `item`; trade; other: see `special`. */
  trigger: 'level' | 'item' | 'trade' | 'other';
  level?: number;
  /** Needs high friendship or affection. */
  friendship?: true;
  item?: string;
  /** Item the Pokémon must hold (level-up or trade). */
  held?: string;
  time?: 'day' | 'night' | 'dusk';
  gender?: 'female' | 'male';
  /** Must know this move. */
  move?: string;
  /** Must know a move of this type. */
  moveType?: string;
  /**
   * Requirements with no general rule, as short codes: the trigger itself when it's
   * unusual ("shed", "spin", "use-move:rage-fist:20"...) and extra conditions
   * ("rain", "upside-down", "party:remoraid", "stats:>", "location"...).
   */
  special?: string[];
}

export interface EvolutionRow {
  from: number;
  to: number;
  /** Alternatives: meeting any one of them is enough. */
  ways: EvolutionWay[];
  /** Only a regional form evolves this way (e.g. Galarian Farfetch'd into Sirfetch'd). */
  regional?: true;
}

const STANDARD_TRIGGERS: Record<string, EvolutionWay['trigger']> = {
  'level-up': 'level',
  'in-battle-level-up': 'level',
  'use-item': 'item',
  trade: 'trade',
};

const TIMES = new Set(['day', 'night', 'dusk']);
const STATS: Record<number, string> = { 1: '>', 0: '=', [-1]: '<' };

function normalize(d: Detail): EvolutionWay {
  const trigger = STANDARD_TRIGGERS[d.trigger.name] ?? 'other';
  const special: string[] = [];
  if (trigger === 'other') {
    const parts = [d.trigger.name];
    if (d.used_move) parts.push(d.used_move.name);
    if (d.min_move_count) parts.push(String(d.min_move_count));
    if (d.min_damage_taken) parts.push(String(d.min_damage_taken));
    special.push(parts.join(':'));
  } else if (d.used_move) {
    special.push(`use-move:${d.used_move.name}`);
  }
  if (d.min_beauty) special.push('beauty');
  if (d.needs_overworld_rain) special.push('rain');
  if (d.turn_upside_down) special.push('upside-down');
  if (d.party_species) special.push(`party:${d.party_species.name}`);
  if (d.party_type) special.push(`party-type:${d.party_type.name}`);
  if (d.trade_species) special.push(`trade-for:${d.trade_species.name}`);
  if (d.relative_physical_stats !== null && STATS[d.relative_physical_stats])
    special.push(`stats:${STATS[d.relative_physical_stats]}`);
  if (d.location) special.push('location');
  if (d.min_steps) special.push(`steps:${d.min_steps}`);
  if (d.needs_multiplayer) special.push('multiplayer');

  const way: EvolutionWay = { trigger };
  if (d.min_level) way.level = d.min_level;
  if (d.min_happiness || d.min_affection) way.friendship = true;
  if (d.item) way.item = d.item.name;
  if (d.held_item) way.held = d.held_item.name;
  if (TIMES.has(d.time_of_day)) way.time = d.time_of_day as EvolutionWay['time'];
  if (d.gender === 1) way.gender = 'female';
  if (d.gender === 2) way.gender = 'male';
  if (d.known_move) way.move = d.known_move.name;
  if (d.known_move_type) way.moveType = d.known_move_type.name;
  if (special.length) way.special = special;
  return way;
}

/** Distinct ways, in a stable order (keys are always written in the same order). */
function dedupe(ways: EvolutionWay[]): EvolutionWay[] {
  const seen = new Map<string, EvolutionWay>();
  for (const w of ways) seen.set(JSON.stringify(w), w);
  return [...seen.values()];
}

async function main() {
  const list = await getJson<{ results: NamedResource[] }>(`${API}/pokemon-species?limit=2000`);
  const species = await mapLimit(list.results, CONCURRENCY, (r) => getJson<SpeciesResponse>(r.url));
  const idByName = new Map(species.map((s) => [s.name, s.id]));
  // Regional forms are separate varieties (meowth-galar, basculin-white-striped);
  // cosmetic ones (shellos-west, deerling-summer) are only forms of the default variety.
  const otherVarieties = new Map(
    species.map((s) => [
      s.name,
      new Set(s.varieties.filter((v) => !v.is_default).map((v) => v.pokemon.name)),
    ]),
  );

  const chainUrls = [
    ...new Set(species.flatMap((s) => (s.evolution_chain ? [s.evolution_chain.url] : []))),
  ];
  console.log(`Species: ${species.length}, evolution chains: ${chainUrls.length}`);
  const chains = await mapLimit(chainUrls, CONCURRENCY, (url) =>
    getJson<{ chain: ChainLink }>(url),
  );

  const rows: EvolutionRow[] = [];
  const skipped: string[] = [];
  const regional: string[] = [];

  const walk = (link: ChainLink) => {
    for (const child of link.evolves_to) {
      const from = idByName.get(link.species.name) ?? idOf(link.species.url);
      const to = idByName.get(child.species.name) ?? idOf(child.species.url);
      // Newer API data has one detail per game; "is_default" marks the current method.
      const defaults = child.evolution_details.filter((d) => d.is_default);
      const details = defaults.length ? defaults : child.evolution_details;
      // The app has no forms: keep what the default form does (any cosmetic form), unless
      // only a regional form evolves into this species (Sirfetch'd, Obstagoon, Overqwil...).
      const regionalForms = otherVarieties.get(link.species.name);
      const ofDefault = details.filter(
        (d) => !d.required_pokemon_form || !regionalForms?.has(d.required_pokemon_form.name),
      );
      const used = ofDefault.length ? ofDefault : details;
      const label = `${link.species.name} > ${child.species.name}`;
      if (used.length === 0) {
        skipped.push(label);
      } else {
        const row: EvolutionRow = { from, to, ways: dedupe(used.map(normalize)) };
        if (!ofDefault.length) {
          row.regional = true;
          regional.push(label);
        }
        rows.push(row);
      }
      walk(child);
    }
  };
  chains.forEach((c) => walk(c.chain));
  rows.sort((a, b) => a.to - b.to);

  const itemNames = [
    ...new Set(rows.flatMap((r) => r.ways.flatMap((w) => [w.item, w.held].filter(Boolean)))),
  ].sort() as string[];
  const items = await mapLimit(itemNames, CONCURRENCY, (name) =>
    getJson<ItemResponse>(`${API}/item/${name}`),
  );
  const itemsOut: Record<string, { en: string; sprite: string | null }> = {};
  for (const item of items) {
    itemsOut[item.name] = {
      en: item.names.find((n) => n.language.name === 'en')?.name ?? item.name,
      sprite: item.sprites.default,
    };
  }

  await writeFile(EVOLUTIONS_OUT, JSON.stringify(rows));
  await writeFile(ITEMS_OUT, JSON.stringify(itemsOut, null, 1));

  const triggers: Record<string, number> = {};
  for (const r of rows)
    for (const t of new Set(r.ways.map((w) => w.trigger))) triggers[t] = (triggers[t] ?? 0) + 1;
  console.log(`Wrote ${rows.length} evolutions (by trigger: ${JSON.stringify(triggers)})`);
  console.log(
    `Wrote ${itemNames.length} items, ${itemNames.filter((n) => !itemsOut[n]?.sprite).length} without sprite`,
  );
  if (regional.length) console.log(`Regional-form only: ${regional.join(', ')}`);
  if (skipped.length) console.warn(`Skipped (no requirements in the API): ${skipped.join(', ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
