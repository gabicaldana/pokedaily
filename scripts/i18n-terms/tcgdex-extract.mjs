// Extract EN -> PT attack names (and trainer card names) from a local clone of
// github.com/tcgdex/cards-database (MIT). Physical TCG uses key `pt` (Brazilian localisation),
// TCG Pocket uses key `pt-br`.
// Usage: node scripts/i18n-terms/tcgdex-extract.mjs <researchDir>
// Expects <researchDir>/raw/tcgdex-src/data (sparse clone: `git sparse-checkout set data`).
// Output: raw/tcgdex-attacks.json  { tcg: { enName: { ptName: count } }, tcgp: {...}, trainers: {...} }
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.argv[2];
const dataDir = path.join(root, 'raw', 'tcgdex-src', 'data');

function* walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.endsWith('.ts')) yield p;
  }
}

function loadCard(file) {
  let src = fs.readFileSync(file, 'utf8');
  if (!/const card\s*:\s*Card/.test(src)) return null;
  src = src
    .replace(/^import .*$/gm, '')
    .replace(/const card\s*:\s*Card\s*=/, 'result =')
    .replace(/^export default .*$/gm, '')
    .replace(/\bas const\b/g, '')
    .replace(/\bas [A-Z]\w*(\[\])?/g, '');
  const ctx = { result: null, Set: {} };
  vm.runInNewContext(src, ctx, { timeout: 1000 });
  return ctx.result;
}

const out = {
  tcg: {},
  tcgp: {},
  trainersTcg: {},
  trainersTcgp: {},
  abilitiesTcg: {},
  abilitiesTcgp: {},
};
const add = (bucket, en, pt) => {
  if (!en || !pt) return;
  en = en.trim();
  pt = pt.trim();
  (bucket[en] ||= {})[pt] = (bucket[en][pt] || 0) + 1;
};
let n = 0,
  fail = 0;
for (const f of walk(dataDir)) {
  let card;
  try {
    card = loadCard(f);
  } catch {
    fail++;
    continue;
  }
  if (!card) continue;
  n++;
  const pocket = f.includes('Pokémon TCG Pocket');
  const key = pocket ? 'pt-br' : 'pt';
  for (const a of card.attacks || []) add(pocket ? out.tcgp : out.tcg, a.name?.en, a.name?.[key]);
  for (const a of card.abilities || [])
    add(pocket ? out.abilitiesTcgp : out.abilitiesTcg, a.name?.en, a.name?.[key]);
  if (card.category === 'Trainer')
    add(pocket ? out.trainersTcgp : out.trainersTcg, card.name?.en, card.name?.[key]);
}
fs.writeFileSync(path.join(root, 'raw', 'tcgdex-attacks.json'), JSON.stringify(out, null, 1));
console.log(
  'cards',
  n,
  'parse failures',
  fail,
  'tcg attack names',
  Object.keys(out.tcg).length,
  'tcgp attack names',
  Object.keys(out.tcgp).length,
);
