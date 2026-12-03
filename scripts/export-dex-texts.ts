/**
 * Exports the English per-game Pokédex texts (and ability descriptions) that need a
 * PT-BR translation, in chunks small enough to translate in one go.
 *
 * Texts whose English equals the Pokémon GO entry for that species are skipped:
 * scripts/build-dex-pt.ts uses GO's OFFICIAL Brazilian text for them.
 *
 * Usage: npm run i18n:dex:export   (needs .cache/pokeapi from build:index and
 *                                   .cache/i18n-terms from i18n:terms)
 * Output: scripts/i18n/dex/source.json   { [id]: [{ v: versions[], en }] }   (all texts)
 *         scripts/i18n/dex/en-NN.json    { "id.n": en }   (only texts to translate)
 *         scripts/i18n/abilities-en.json { [ability]: en }
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { versionInfo } from '../src/domain/games';
import { cleanFlavorText } from '../src/lib/format';
import { loadGoTexts, normalizeForMatch } from './lib/dexTexts';

const CACHE = path.resolve('.cache/pokeapi');
const OUT = path.resolve('scripts/i18n/dex');
const INDEX = path.resolve('src/data/species-index.json');
const CHUNK_CHARS = 45_000;

interface Species {
  flavor_text_entries: {
    flavor_text: string;
    language: { name: string };
    version: { name: string };
  }[];
}

async function main() {
  const index = JSON.parse(await readFile(INDEX, 'utf8')) as { id: number }[];
  const goEn = await loadGoTexts('en');
  const source: Record<number, { v: string[]; en: string }[]> = {};
  const pending: [key: string, en: string][] = [];

  for (const { id } of index) {
    const s = JSON.parse(
      await readFile(path.join(CACHE, `_pokemon_species_${id}_.json`), 'utf8'),
    ) as Species;
    const groups = new Map<string, { v: string[]; en: string }>();
    for (const e of s.flavor_text_entries) {
      if (e.language.name !== 'en' || !versionInfo(e.version.name)) continue;
      const en = cleanFlavorText(e.flavor_text);
      const k = normalizeForMatch(en);
      const g = groups.get(k);
      if (g) g.v.push(e.version.name);
      else groups.set(k, { v: [e.version.name], en });
    }
    source[id] = [...groups.values()];
    const official = goEn.get(`pokemon_desc_${String(id).padStart(4, '0')}`);
    source[id].forEach((g, n) => {
      if (!official || normalizeForMatch(official) !== normalizeForMatch(g.en))
        pending.push([`${id}.${n}`, g.en]);
    });
  }

  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, 'source.json'), JSON.stringify(source));

  let chunk: Record<string, string> = {};
  let size = 0;
  let n = 0;
  const flush = async () => {
    if (!size) return;
    n++;
    await writeFile(
      path.join(OUT, `en-${String(n).padStart(2, '0')}.json`),
      JSON.stringify(chunk, null, 1),
    );
    chunk = {};
    size = 0;
  };
  for (const [key, en] of pending) {
    chunk[key] = en;
    size += en.length;
    if (size >= CHUNK_CHARS) await flush();
  }
  await flush();

  const abilities = JSON.parse(
    await readFile(path.resolve('src/data/abilities.json'), 'utf8'),
  ) as Record<string, [string, string]>;
  await writeFile(
    path.resolve('scripts/i18n/abilities-en.json'),
    JSON.stringify(
      Object.fromEntries(Object.entries(abilities).map(([k, v]) => [k, v[1]])),
      null,
      1,
    ),
  );

  const total = Object.values(source).reduce((sum, g) => sum + g.length, 0);
  console.log(
    `${total} texts, ${total - pending.length} official (GO), ${pending.length} to translate in ${n} chunks`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
