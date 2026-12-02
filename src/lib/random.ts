/**
 * cyrb53: fast, well-distributed 53-bit string hash.
 * Deterministic across browsers and Node — used to derive the daily seed.
 */
export function hashString(input: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** mulberry32: tiny seeded PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks an item with probability proportional to its weight. Items with weight <= 0 never win. */
export function weightedPick<T>(
  items: readonly T[],
  weight: (item: T) => number,
  rng: () => number,
): T {
  let total = 0;
  for (const item of items) total += Math.max(0, weight(item));
  if (items.length === 0 || total <= 0)
    throw new Error('weightedPick: no items with positive weight');

  let target = rng() * total;
  for (const item of items) {
    const w = Math.max(0, weight(item));
    if (target < w) return item;
    target -= w;
  }
  // Floating point safety net: return last positive-weight item.
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i] as T;
    if (weight(item) > 0) return item;
  }
  throw new Error('weightedPick: unreachable');
}
