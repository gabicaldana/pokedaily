// Build base.json: PokéAPI identifier -> { id, en } for moves, abilities and evolution items.
// Input: PokéAPI CSVs (data/v2/csv in github.com/PokeAPI/pokeapi), downloaded to raw/csv by 00-download.sh.
// Usage: node scripts/i18n-terms/base.mjs <researchDir>
import fs from 'node:fs';
import path from 'node:path';

const root =
  process.argv[2] ||
  path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const csvDir = path.join(root, 'raw', 'csv');

function readCsv(name) {
  const txt = fs.readFileSync(path.join(csvDir, name + '.csv'), 'utf8').replace(/\r/g, '');
  const lines = txt.split('\n').filter(Boolean);
  const head = lines[0].split(',');
  return lines.slice(1).map((l) => {
    // simple CSV parser with quotes
    const out = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) {
        if (c === '"' && l[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') {
        out.push(cur);
        cur = '';
      } else cur += c;
    }
    out.push(cur);
    return Object.fromEntries(head.map((h, i) => [h, out[i]]));
  });
}

const EN = '9';
function names(table, idCol) {
  const m = {};
  for (const r of readCsv(table)) if (r.local_language_id === EN) m[r[idCol]] = r.name;
  return m;
}

const moveEn = names('move_names', 'move_id');
const moves = {};
for (const r of readCsv('moves'))
  if (+r.id < 10000) moves[r.identifier] = { id: +r.id, en: moveEn[r.id] };
// The API list (move?limit=2000) also has the 18 Shadow moves (Colosseum/XD, ids 10001+), absent from moves.csv.
const apiMoves = JSON.parse(
  fs.readFileSync(path.join(root, 'raw', 'move-list.json'), 'utf8'),
).results;
for (const m of apiMoves)
  if (!moves[m.name]) {
    moves[m.name] = {
      id: +m.url.split('/').slice(-2)[0],
      en: m.name
        .split('-')
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(' '),
    };
  }

const abEn = names('ability_names', 'ability_id');
const abilities = {};
for (const r of readCsv('abilities'))
  if (+r.id < 10000) abilities[r.identifier] = { id: +r.id, en: abEn[r.id] };

const itemEn = names('item_names', 'item_id');
const itemRows = readCsv('items');
const byId = Object.fromEntries(itemRows.map((r) => [r.id, r]));
const cats = Object.fromEntries(readCsv('item_categories').map((r) => [r.id, r.identifier]));
const evoIds = new Set();
for (const e of readCsv('pokemon_evolution')) {
  if (e.trigger_item_id) evoIds.add(e.trigger_item_id);
  if (e.held_item_id) evoIds.add(e.held_item_id);
}
const items = {};
for (const r of itemRows) {
  const cat = cats[r.category_id];
  const inChain = evoIds.has(r.id);
  if (inChain || cat === 'evolution' || cat === 'species-specific') {
    items[r.identifier] = { id: +r.id, en: itemEn[r.id], cat, inChain };
  }
}

fs.writeFileSync(
  path.join(root, 'raw', 'base.json'),
  JSON.stringify({ moves, abilities, items }, null, 1),
);
console.log(
  'moves',
  Object.keys(moves).length,
  'abilities',
  Object.keys(abilities).length,
  'items',
  Object.keys(items).length,
  'items in chains',
  Object.values(items).filter((i) => i.inChain).length,
);
