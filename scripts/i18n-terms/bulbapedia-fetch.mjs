// Fetch the Brazilian Portuguese row of Bulbapedia's "In other languages" table for every move,
// ability and evolution item in raw/base.json, via the MediaWiki API (batched, 50 titles/request,
// ~1 request per second, generic User-Agent, no personal data).
//
// NOTE: not executed during the research run: bulbapedia.bulbagarden.net reset the TLS connection
// from the research machine's network (same for pokemon.com and serebii.net, so it looks like a
// network filter, not a Bulbapedia block). Run it from a network that can reach Bulbapedia; it
// writes raw/bulba.json, which 04-build.mjs picks up automatically on the next build.
//
// Usage: node scripts/i18n-terms/bulbapedia-fetch.mjs <researchDir> [--self-test]
// Output raw/bulba.json: { moves|abilities|items: { pokeapiName: { title, raw, names: [{ n, notes, kind }] } } }
//   kind: "game" (note cites a game/app: GO, UNITE, Masters, TCG, Sleep, Café, Champions, ...),
//         "anime" (note cites anime/movie/manga only), "plain" (no note).
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://bulbapedia.bulbagarden.net/w/api.php';
const UA = 'pokedaily-i18n-research';
const DELAY_MS = 1100;

export function stripMarkup(s) {
  return s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{tt\|([^|}]*)\|[^}]*\}\}/gi, '$1') // {{tt|text|tooltip}} -> text
    .replace(/\{\{(?:sup|sc|color)[^|}]*\|([^}]*)\}\}/gi, '$1')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1') // [[link|text]] -> text
    .replace(/'''?/g, '')
    .replace(/<\/?(?:span|small|sup|i|b)[^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const GAME_RX =
  /\b(GO|UNITE|Masters|TCG|Trading Card|Sleep|Caf[eé]|Champions|Pocket|Quest|Shuffle|Mystery Dungeon|Rumble|Scarlet|Violet|Winds|Waves|games?|HOME)\b/i;
const ANIME_RX =
  /\b(anime|EP\d*|episode|movie|M\d+|manga|Adventures|Journeys|Horizons|dub|series)\b/i;

// Split one pt_br value into { n, notes, kind } entries.
export function parsePtBr(value) {
  const out = [];
  // Notes may be in {{tt|*|note}}, (note), <sup>note</sup> or <small>note</small>.
  for (let part of value.split(/<br\s*\/?>|\n\*/i)) {
    const notes = [];
    part = part.replace(/\{\{tt\|\*\|([^}]*)\}\}/gi, (_, t) => {
      notes.push(t);
      return '';
    });
    part = part.replace(/<(sup|small)>([\s\S]*?)<\/\1>/gi, (_, __, t) => {
      notes.push(stripMarkup(t));
      return '';
    });
    part = part.replace(/\(([^)]*)\)/g, (_, t) => {
      notes.push(stripMarkup(t));
      return '';
    });
    const n = stripMarkup(part)
      .replace(/^[*:\s]+/, '')
      .trim();
    if (!n || /^[-—?]$/.test(n)) continue;
    const note = notes.join('; ');
    const kind = !note
      ? 'plain'
      : GAME_RX.test(note)
        ? 'game'
        : ANIME_RX.test(note)
          ? 'anime'
          : 'plain';
    out.push({ n, notes: note, kind });
  }
  return out;
}

// Pull the pt_br parameter out of {{langtable ...}} (or the older "langtable"-like templates).
export function extractPtBr(wikitext) {
  const i = wikitext.search(/==\s*In other languages\s*==/i);
  const sect = i >= 0 ? wikitext.slice(i) : wikitext;
  const m = sect.match(/\|\s*pt_br\s*=([\s\S]*?)(?=\n?\s*\|\s*[a-z_]{2,8}\s*=|\n\}\}|\}\}\s*$)/i);
  return m ? m[1].trim() : null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchBatch(titles) {
  const u = new URL(API);
  u.search = new URLSearchParams({
    action: 'query',
    prop: 'revisions',
    rvprop: 'content',
    rvslots: 'main',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    titles: titles.join('|'),
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(u, { headers: { 'User-Agent': UA } });
    if (r.ok) return r.json();
    await sleep(5000 * (attempt + 1));
  }
  throw new Error('failed batch ' + titles[0]);
}

function titleFor(set, en) {
  if (set === 'moves') return `${en} (move)`;
  if (set === 'abilities') return `${en} (Ability)`;
  return en; // items: page title is the plain English name
}

async function main() {
  const root = process.argv[2];
  if (process.argv.includes('--self-test')) return selfTest();
  const base = JSON.parse(fs.readFileSync(path.join(root, 'raw', 'base.json'), 'utf8'));
  const outFile = path.join(root, 'raw', 'bulba.json');
  const out = fs.existsSync(outFile)
    ? JSON.parse(fs.readFileSync(outFile, 'utf8'))
    : { moves: {}, abilities: {}, items: {} };
  for (const set of ['abilities', 'moves', 'items']) {
    const todo = Object.entries(base[set]).filter(([k]) => !out[set][k]);
    for (let i = 0; i < todo.length; i += 50) {
      const chunk = todo.slice(i, i + 50);
      const byTitle = new Map(chunk.map(([k, v]) => [titleFor(set, v.en), k]));
      const j = await fetchBatch([...byTitle.keys()]);
      // follow normalisation + redirects back to the requested title
      const alias = new Map();
      for (const x of [...(j.query?.normalized || []), ...(j.query?.redirects || [])])
        alias.set(x.to, x.from);
      const origin = (t) => {
        let cur = t;
        for (let s = 0; s < 4 && !byTitle.has(cur) && alias.has(cur); s++) cur = alias.get(cur);
        return cur;
      };
      for (const p of j.query?.pages || []) {
        const key = byTitle.get(origin(p.title));
        if (!key) continue;
        const text = p.revisions?.[0]?.slots?.main?.content;
        if (!text) {
          out[set][key] = { title: p.title, missing: true };
          continue;
        }
        const raw = extractPtBr(text);
        out[set][key] = { title: p.title, raw, names: raw ? parsePtBr(raw) : [] };
      }
      fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
      console.log(set, Math.min(i + 50, todo.length), '/', todo.length);
      await sleep(DELAY_MS);
    }
  }
}

function selfTest() {
  const sample = `==In other languages==
{{langtable|type=Electric
|zh_yue=十萬伏特 ''{{tt|Sahp-maahn Fuhk-dahk|Hundred thousand volt}}''
|fr=Tonnerre
|pt_br=Relâmpago (TCG, anime)<br>Choque do Trovão {{tt|*|EP001}}<br>Raio (Pokémon GO)
|es=Rayo
}}`;
  const v = extractPtBr(sample);
  console.log(JSON.stringify(v), JSON.stringify(parsePtBr(v), null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
