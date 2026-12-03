/**
 * Builds the PT-BR per-game Pokédex texts and ability descriptions used by the app.
 *
 *  - src/data/i18n/dex/NN.json  (species split in buckets of 50, loaded on demand)
 *      { [id]: [[versions (comma-separated), text, source]] }
 *      source "go": OFFICIAL Pokémon GO text (its English matches that game's entry)
 *      source "pd": PokéDaily translation (scripts/i18n/dex/pt-NN.json)
 *  - src/data/i18n/abilities-desc-pt-BR.json  { [ability]: { d, s: "pd" } }
 *
 * Usage: npm run i18n:dex:build   (after i18n:dex:export and the pt-NN.json translations)
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadGoTexts, normalizeForMatch } from './lib/dexTexts';

const DIR = path.resolve('scripts/i18n/dex');
const OUT = path.resolve('src/data/i18n/dex');
export const BUCKET_SIZE = 50;

const readJson = async <T>(file: string) => JSON.parse(await readFile(file, 'utf8')) as T;
const clean = (t: string) => t.replace(/\s+/g, ' ').trim();
/** Same official terms the species table enforces. */
const officialTerms = (t: string) =>
  t.replace(/\bBerries\b/g, 'Frutas').replace(/\bBerry\b/g, 'Fruta');

async function main() {
  const source = await readJson<Record<string, { v: string[]; en: string }[]>>(
    path.join(DIR, 'source.json'),
  );
  const translated: Record<string, string> = {};
  for (const f of (await readdir(DIR)).filter((f) => /^pt-\d+\.json$/.test(f)).sort())
    Object.assign(translated, await readJson<Record<string, string>>(path.join(DIR, f)));

  const goEn = await loadGoTexts('en');
  const goPt = await loadGoTexts('pt');

  const buckets = new Map<number, Record<string, [string, string, string][]>>();
  let official = 0;
  let ours = 0;
  let missing = 0;
  for (const [id, groups] of Object.entries(source)) {
    const key = `pokemon_desc_${id.padStart(4, '0')}`;
    const goEnText = goEn.get(key);
    const goPtText = goPt.get(key);
    const rows: [string, string, string][] = [];
    groups.forEach((g, n) => {
      if (goEnText && goPtText && normalizeForMatch(goEnText) === normalizeForMatch(g.en)) {
        rows.push([g.v.join(','), clean(goPtText), 'go']);
        official++;
      } else if (translated[`${id}.${n}`]) {
        rows.push([g.v.join(','), officialTerms(clean(translated[`${id}.${n}`]!)), 'pd']);
        ours++;
      } else {
        missing++;
      }
    });
    if (!rows.length) continue;
    const b = Math.floor((Number(id) - 1) / BUCKET_SIZE);
    if (!buckets.has(b)) buckets.set(b, {});
    buckets.get(b)![id] = rows;
  }

  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  for (const [b, data] of buckets)
    await writeFile(path.join(OUT, `${String(b).padStart(2, '0')}.json`), JSON.stringify(data));
  console.log(
    `Pokédex texts: ${official} official (GO), ${ours} PokéDaily translation, ${missing} still English`,
  );

  const abilitiesPt = path.resolve('scripts/i18n/abilities-pt.json');
  if (existsSync(abilitiesPt)) {
    const pt = await readJson<Record<string, string>>(abilitiesPt);
    const out = Object.fromEntries(
      Object.entries(pt).map(([k, d]) => [k, { d: officialTerms(clean(d)), s: 'pd' }]),
    );
    await writeFile(path.resolve('src/data/i18n/abilities-desc-pt-BR.json'), JSON.stringify(out));
    console.log(`Ability descriptions: ${Object.keys(out).length} PokéDaily translation`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
