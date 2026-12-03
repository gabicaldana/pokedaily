import type { GameEntry } from '@/domain/models';

/**
 * PT-BR per-game Pokédex texts (built by scripts/build-dex-pt.ts), split in buckets of
 * 50 species so a detail page only downloads its own slice.
 * Row: [versions (comma-separated), text, source "go" (official) | "pd" (PokéDaily)].
 */
type Bucket = Record<string, [string, string, string][] | undefined>;

const BUCKET_SIZE = 50;
const loaders = import.meta.glob<Bucket>('/src/data/i18n/dex/*.json', { import: 'default' });

export const bucketFile = (id: number) =>
  `/src/data/i18n/dex/${String(Math.floor((id - 1) / BUCKET_SIZE)).padStart(2, '0')}.json`;

/** Replaces English game texts with PT-BR ones when available; keeps the original. */
export async function localizeGameEntries(id: number, entries: GameEntry[]): Promise<GameEntry[]> {
  const load = loaders[bucketFile(id)];
  if (!load || entries.length === 0) return entries;
  let rows: Bucket[string];
  try {
    rows = (await load())[id];
  } catch {
    return entries; // e.g. offline before the chunk was cached: show the originals.
  }
  if (!rows) return entries;
  const byVersion = new Map<string, { text: string; official: boolean }>();
  for (const [versions, text, source] of rows)
    for (const v of versions.split(',')) byVersion.set(v, { text, official: source === 'go' });
  return entries.map((e) => {
    const pt = byVersion.get(e.version);
    if (!pt || e.lang.startsWith('pt')) return e;
    return { ...e, text: pt.text, lang: 'pt-BR', translated: !pt.official, original: e.text };
  });
}
