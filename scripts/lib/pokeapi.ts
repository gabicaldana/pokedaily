/**
 * Shared helpers for build scripts: a polite PokéAPI client with an on-disk cache
 * (.cache/pokeapi) and a concurrency-limited map.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const API = 'https://pokeapi.co/api/v2';
const CACHE_DIR = path.resolve('.cache/pokeapi');

export interface NamedResource {
  name: string;
  url: string;
}

export async function getJson<T>(url: string, attempt = 1): Promise<T> {
  const key = url.replace(API, '').replace(/[^a-z0-9]+/gi, '_') + '.json';
  const cacheFile = path.join(CACHE_DIR, key);
  if (existsSync(cacheFile)) {
    return JSON.parse(await readFile(cacheFile, 'utf8')) as T;
  }
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'pokedaily-index-builder' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const data = (await res.json()) as T;
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cacheFile, JSON.stringify(data));
    return data;
  } catch (err) {
    if (attempt >= 4) throw err;
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    return getJson<T>(url, attempt + 1);
  }
}

export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i] as T);
      done++;
      if (done % 100 === 0) console.log(`  ${done}/${items.length}`);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

export const idOf = (url: string) => Number(/\/(\d+)\/?$/.exec(url)?.[1]);

export const cleanText = (text: string) =>
  text
    .replace(/[\f\n\r­]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
