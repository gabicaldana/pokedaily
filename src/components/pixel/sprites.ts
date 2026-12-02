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
