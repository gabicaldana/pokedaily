/** Pixel-art sprite data: character maps (one string per row, '.' = transparent). */
export type SpriteMap = readonly string[];

/** Shared palette. `K` follows `currentColor` so sprites inherit text colour. */
export const SPRITE_PALETTE: Record<string, string> = {
  K: 'currentColor',
  t: 'var(--sprite-tint, var(--brand-200))',
  w: '#fffef6',
  h: '#ffffff',
  s: '#c9cdb8',
  y: 'var(--highlight-200)',
  r: 'var(--red-500)',
  g: 'var(--brand-500)',
  G: 'var(--brand-700)',
  l: 'var(--brand-300)',
  b: 'var(--accent-400)',
  n: '#9a6b45',
  T: 'var(--ball-top, var(--brand-500))',
  U: 'var(--ball-top-light, var(--brand-300))',
  D: 'var(--ball-top-dark, var(--brand-700))',
};

/**
 * Palette for the 16×16 icon set, in hue-shifted ramps (shadows lean cool,
 * highlights warm), Stardew-style: each material is outlined with its own
 * darkest tone instead of black. `K` still follows `currentColor`.
 */
export const ICON_PALETTE: Record<string, string> = {
  K: 'currentColor',
  k: '#2b1d2e',
  // greens (leaf)
  G: '#1f4a35',
  g: '#3d8a3a',
  l: '#74bb45',
  L: '#c2e27a',
  // reds
  Q: '#5c1a2e',
  q: '#97283a',
  r: '#c93a3f',
  R: '#ec5f4f',
  e: '#ffa58a',
  // golds
  O: '#6b3414',
  o: '#c4691e',
  y: '#f2b130',
  Y: '#ffe17c',
  // blues
  B: '#22306b',
  b: '#3b6dc2',
  c: '#5fb2ea',
  C: '#c2f0fb',
  // browns (wood)
  N: '#47220f',
  n: '#874521',
  m: '#c47b3c',
  M: '#ecb877',
  // neutrals
  a: '#55506a',
  A: '#9a95ad',
  W: '#d9d6e4',
  w: '#fffdf4',
  s: '#f1dfbd',
  S: '#d2b384',
  // pinks
  P: '#7a2453',
  p: '#d9568b',
  i: '#f8a8c8',
};

interface Run {
  x: number;
  y: number;
  w: number;
  c: string;
}

export function spriteRuns(map: SpriteMap): Run[] {
  const runs: Run[] = [];
  map.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x]!;
      let w = 1;
      while (row[x + w] === c) w++;
      if (c !== '.') runs.push({ x, y, w, c });
      x += w;
    }
  });
  return runs;
}

/**
 * 16×16 pixel Poké Ball. Top half uses T (base), U (light) and D (dark), which
 * read the `--ball-*` custom properties so colour variants are just CSS.
 */
export const POKEBALL_SPRITE: SpriteMap = [
  '.....KKKKKK.....',
  '...KKTTTTTTKK...',
  '..KTUUTTTTTTDK..',
  '.KTUUTTTTTTTTDK.',
  '.KTUTTTTTTTTTDK.',
  'KTTTTTTTTTTTTTDK',
  'KTTTTKKKKKKTTTDK',
  'KKKKKKhwwwKKKKKK',
  'KKKKKKwwwwKKKKKK',
  'KwwwwKKKKKKwwwsK',
  'KwwwwwwwwwwwwwsK',
  '.KwwwwwwwwwwwsK.',
  '.KwwwwwwwwwwssK.',
  '..KwwwwwwwwssK..',
  '...KKssssssKK...',
  '.....KKKKKK.....',
];
