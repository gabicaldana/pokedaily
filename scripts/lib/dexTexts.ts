/** Shared helpers for the per-game Pokédex text translation scripts. */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const GO_DIR = path.resolve('.cache/i18n-terms/raw');

/** Pokémon GO text table (holoholo-text mirror preferred; created by npm run i18n:terms). */
export async function loadGoTexts(lang: 'en' | 'pt'): Promise<Map<string, string>> {
  const file = ['holo', 'go']
    .map((p) => path.join(GO_DIR, `${p}-${lang}.json`))
    .find((f) => existsSync(f));
  if (!file) throw new Error('Pokémon GO texts missing: run npm run i18n:terms first');
  const { data } = JSON.parse(await readFile(file, 'utf8')) as { data: string[] };
  const map = new Map<string, string>();
  for (let i = 0; i + 1 < data.length; i += 2) map.set(data[i]!, data[i + 1]!);
  return map;
}

/** Comparison key that ignores case, accents, spacing and punctuation. */
export const normalizeForMatch = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
