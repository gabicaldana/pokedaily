// Combine official sources into moves-pt-BR.json, abilities-pt-BR.json, items-pt-BR.json.
// Inputs (all under <researchDir>/raw): base.json (01-base), go-en.json + go-pt.json (00-download),
// tcgdex-attacks.json (03-tcgdex-extract), bulba.json (05-bulbapedia-fetch, optional).
// Usage: node scripts/i18n-terms/build.mjs <researchDir>
// Also writes raw/build-report.json (counts, conflicts, per-source candidates) for REPORT.md.
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const raw = (f) => path.join(root, 'raw', f);
const readJson = (f) => JSON.parse(fs.readFileSync(raw(f), 'utf8'));
const base = readJson('base.json');

const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Source priority: lower = more authoritative. (No mainline/Champions PT-BR text exists yet.)
const RANK = {
  champions: 0,
  go: 1,
  'bulba-game': 2,
  bulba: 3,
  tcgp: 4,
  tcgdex: 5,
  'bulba-tcg': 5,
  'bulba-anime': 9,
};
const INCLUDE = new Set(['champions', 'go', 'bulba-game', 'bulba', 'tcgp', 'tcgdex', 'bulba-tcg']); // anime excluded

const apos = (s) => s.replace(/[’‘`]/g, "'").trim();

// ---------- Pokémon GO ----------
function loadGo(f) {
  const d = readJson(f).data;
  const m = {};
  for (let i = 0; i < d.length; i += 2) m[d[i]] = d[i + 1];
  return m;
}
// Prefer sora10pls/holoholo-text (updated weekly) over PokeMiners/pogo_assets (last update Aug 2025); same format.
const GO_PREFIX = fs.existsSync(raw('holo-pt.json')) ? 'holo' : 'go';
const goEn = loadGo(GO_PREFIX + '-en.json');
const goPt = loadGo(GO_PREFIX + '-pt.json');
// GO English spellings that differ from the main-series English name (normalised -> pokeapi name)
const GO_ALIAS = { vicegrip: 'vise-grip', superpower: 'superpower' };

function goCandidates(set, keyRx) {
  const idx = {};
  for (const [k, v] of Object.entries(base[set])) idx[norm(v.en)] = k;
  const res = {}; // pokeapi -> Set of pt values (with go keys)
  for (const [gk, en] of Object.entries(goEn)) {
    if (!keyRx.test(gk) || !goPt[gk]) continue;
    if (en.endsWith('+')) continue; // GO-only boosted variants (Aeroblast+, Sacred Fire++)
    const n = norm(en);
    const key = idx[n] || (GO_ALIAS[n] && base[set][GO_ALIAS[n]] ? GO_ALIAS[n] : null);
    if (!key) continue;
    (res[key] ||= []).push({ n: apos(goPt[gk]), ref: gk, en });
  }
  return res;
}

// ---------- TCGdex ----------
const tcg = readJson('tcgdex-attacks.json');
const tcgTies = {};
function tcgCandidates(set, bucket) {
  const res = {};
  const byEn = {};
  for (const [en, pts] of Object.entries(bucket)) (byEn[apos(en)] ||= []).push(pts);
  for (const [k, v] of Object.entries(base[set])) {
    const hits = byEn[apos(v.en)];
    if (!hits) continue;
    // Group spellings case-insensitively; drop values left untranslated (PT == EN placeholder).
    const groups = {};
    for (const pts of hits)
      for (const [pt0, c] of Object.entries(pts)) {
        const pt = apos(pt0).replace(/\s+/g, ' ');
        if (pt.toLowerCase() === apos(v.en).toLowerCase()) continue;
        const g = (groups[pt.toLocaleLowerCase('pt-BR')] ||= { total: 0, forms: {} });
        g.total += c;
        g.forms[pt] = (g.forms[pt] || 0) + c;
      }
    const sorted = Object.values(groups)
      .sort((a, b) => b.total - a.total)
      .map((g) => ({
        n: Object.entries(g.forms).sort((a, b) => b[1] - a[1])[0][0],
        count: g.total,
      }));
    // A tie between two spellings means the TCG itself is inconsistent: do not pick one.
    if (sorted.length > 1 && sorted[0].count === sorted[1].count) {
      (tcgTies[set] ||= {})[k] = sorted;
      continue;
    }
    if (sorted.length) res[k] = sorted;
  }
  return res;
}

// ---------- Bulbapedia (optional) ----------
const bulba = fs.existsSync(raw('bulba.json')) ? readJson('bulba.json') : null;
function bulbaCandidates(set) {
  const res = {};
  if (!bulba) return res;
  for (const [k, e] of Object.entries(bulba[set] || {})) {
    for (const x of e.names || []) {
      let tag = 'bulba';
      if (x.kind === 'anime') tag = 'bulba-anime';
      else if (x.kind === 'game')
        tag = /\bGO\b/.test(x.notes)
          ? 'go'
          : /TCG|Trading Card|Pocket/i.test(x.notes) &&
              !/UNITE|Masters|Sleep|Champions|Caf/i.test(x.notes)
            ? 'bulba-tcg'
            : 'bulba-game';
      (res[k] ||= []).push({ n: x.n, tag: tag === 'go' ? 'bulba-game' : tag, notes: x.notes });
    }
  }
  return res;
}

// ---------- combine ----------
const report = {
  counts: {},
  conflicts: {},
  goInternalVariants: {},
  tcgVariants: {},
  sourcesAgree: {},
};

function combine(set, cands) {
  const out = {};
  const conflicts = [];
  for (const key of Object.keys(base[set])) {
    const list = []; // { n, s, detail }
    for (const [tag, c] of Object.entries(cands)) {
      const v = c[key];
      if (!v || !v.length) continue;
      if (tag === 'go') {
        const uniq = [...new Set(v.map((x) => x.n))];
        if (uniq.length > 1) (report.goInternalVariants[set] ||= {})[key] = v;
        list.push({ n: uniq[0], s: 'go', detail: v.map((x) => x.ref).join(',') });
      } else if (tag === 'tcgp' || tag === 'tcgdex') {
        if (v.length > 1) (report.tcgVariants[set] ||= {})[key + ' [' + tag + ']'] = v;
        list.push({ n: v[0].n, s: tag, detail: v.map((x) => `${x.n} x${x.count}`).join(' | ') });
      } else if (tag === 'bulba') {
        for (const x of v) list.push({ n: x.n, s: x.tag, detail: x.notes });
      }
    }
    const usable = list.filter((x) => INCLUDE.has(x.s)).sort((a, b) => RANK[a.s] - RANK[b.s]);
    if (!usable.length) continue;
    const pick = usable[0];
    out[key] = { n: pick.n, s: pick.s };
    // pairwise agreement between sources (case-insensitive), for the report
    for (let i = 0; i < usable.length; i++)
      for (let j = i + 1; j < usable.length; j++) {
        const a = usable[i],
          b = usable[j];
        if (a.s === b.s) continue;
        const o = ((report.overlap ||= {})[`${set}:${a.s}~${b.s}`] ||= {
          overlap: 0,
          agree: 0,
          disagree: [],
        });
        o.overlap++;
        if (a.n.toLocaleLowerCase('pt-BR') === b.n.toLocaleLowerCase('pt-BR')) o.agree++;
        else o.disagree.push(`${base[set][key].en}: ${a.n} / ${b.n}`);
      }
    const distinct = [...new Set(usable.map((x) => x.n.toLocaleLowerCase('pt-BR')))];
    if (distinct.length > 1)
      conflicts.push({ key, en: base[set][key].en, chosen: pick, all: usable });
  }
  report.conflicts[set] = conflicts;
  const bySrc = {};
  for (const v of Object.values(out)) bySrc[v.s] = (bySrc[v.s] || 0) + 1;
  // how many entries each source could supply (before priority)
  const avail = {};
  for (const [tag, c] of Object.entries(cands))
    avail[tag] = Object.keys(c).filter((k) => base[set][k]).length;
  report.counts[set] = {
    total: Object.keys(base[set]).length,
    covered: Object.keys(out).length,
    chosenBySource: bySrc,
    availableBySource: avail,
  };
  fs.writeFileSync(
    path.join(root, `${set}-pt-BR.json`),
    JSON.stringify(sortKeys(out), null, 1) + '\n',
  );
  return out;
}
const sortKeys = (o) =>
  Object.fromEntries(
    Object.keys(o)
      .sort()
      .map((k) => [k, o[k]]),
  );

combine('moves', {
  go: goCandidates('moves', /^move_name_\d+$/),
  bulba: bulbaCandidates('moves'),
  tcgp: tcgCandidates('moves', tcg.tcgp),
  tcgdex: tcgCandidates('moves', tcg.tcg),
});
combine('abilities', {
  bulba: bulbaCandidates('abilities'),
});
combine('items', {
  go: goCandidates('items', /^item_.*_name$/),
  bulba: bulbaCandidates('items'),
  tcgp: tcgCandidates('items', tcg.trainersTcgp),
  tcgdex: tcgCandidates('items', tcg.trainersTcg),
});

report.tcgTies = tcgTies;
fs.writeFileSync(raw('build-report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.counts, null, 1));
console.log(
  'conflicts',
  Object.fromEntries(Object.entries(report.conflicts).map(([k, v]) => [k, v.length])),
);
