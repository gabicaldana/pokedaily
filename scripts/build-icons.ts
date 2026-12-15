/**
 * Generates the PWA / home-screen icons from the 16×16 Poké Ball sprite.
 * Pixels are scaled by whole numbers (nearest neighbour) so the art stays crisp.
 *
 *   npm run build:icons   → public/icons/*.png + public/favicon.svg
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { POKEBALL_SPRITE, spriteRuns } from '../src/components/pixel/sprites';

/** Literal colours for the sprite keys (the app uses CSS variables). */
const COLORS: Record<string, string> = {
  K: '#1d2b22',
  T: '#4f8a3c',
  U: '#96c064',
  D: '#2f5a2a',
  w: '#fffef6',
  h: '#ffffff',
  s: '#c9cdb8',
};
const BACKGROUND = '#f2f0df';
const SHADOW = '#d8d6bf';

type RGBA = [number, number, number, number];
const hex = (h: string): RGBA => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
  255,
];

// ---------- Minimal PNG encoder (RGBA, no filtering) ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    Buffer.from(pixels.buffer, y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Icon rendering ----------

/** Paper background, the ball scaled ×`scale` and centred, plus a hard drop shadow. */
function renderIcon(size: number, scale: number): Buffer {
  const px = new Uint8Array(size * size * 4);
  const fill = (x0: number, y0: number, w: number, h: number, c: RGBA) => {
    for (let y = Math.max(0, y0); y < Math.min(size, y0 + h); y++)
      for (let x = Math.max(0, x0); x < Math.min(size, x0 + w); x++) px.set(c, (y * size + x) * 4);
  };
  fill(0, 0, size, size, hex(BACKGROUND));
  const art = 16 * scale;
  const off = Math.floor((size - art) / 2);
  const runs = spriteRuns(POKEBALL_SPRITE);
  for (const r of runs)
    fill(off + (r.x + 1) * scale, off + (r.y + 1) * scale, r.w * scale, scale, hex(SHADOW));
  for (const r of runs)
    fill(off + r.x * scale, off + r.y * scale, r.w * scale, scale, hex(COLORS[r.c]!));
  return encodePng(size, size, px);
}

/**
 * Android status-bar badge: only the alpha channel shows, in one colour. The outline and
 * the top half stay solid; the white bottom half and the button's centre are see-through,
 * so it still reads as a Poké Ball.
 */
function renderBadge(size: number, scale: number): Buffer {
  const px = new Uint8Array(size * size * 4); // transparent
  const solid = new Set(['K', 'T', 'U', 'D']);
  const art = 16 * scale;
  const off = Math.floor((size - art) / 2);
  for (const r of spriteRuns(POKEBALL_SPRITE)) {
    if (!solid.has(r.c)) continue;
    for (let y = off + r.y * scale; y < off + (r.y + 1) * scale; y++)
      for (let x = off + r.x * scale; x < off + (r.x + r.w) * scale; x++)
        px.set([255, 255, 255, 255], (y * size + x) * 4);
  }
  return encodePng(size, size, px);
}

const OUT = 'public/icons';
mkdirSync(OUT, { recursive: true });
const ICONS: [file: string, size: number, scale: number][] = [
  ['icon-192.png', 192, 10], // "any": ball fills ~83%
  ['icon-512.png', 512, 28],
  ['maskable-512.png', 512, 20], // ball inside the 80% safe zone
  ['apple-touch-icon.png', 180, 9],
];
for (const [file, size, scale] of ICONS) {
  writeFileSync(`${OUT}/${file}`, renderIcon(size, scale));
  console.log(`✓ ${OUT}/${file}`);
}

writeFileSync(`${OUT}/badge-96.png`, renderBadge(96, 5));
console.log(`✓ ${OUT}/badge-96.png`);

const rects = spriteRuns(POKEBALL_SPRITE)
  .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${COLORS[r.c]}"/>`)
  .join('');
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>\n`,
);
console.log('✓ public/favicon.svg');
