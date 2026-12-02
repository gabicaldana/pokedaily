import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import type { Biome } from '@/domain/habitat';
import pastelStyles from './HabitatScene.pastel.module.css';
import pixelStyles from './HabitatScene.pixel.module.css';
import { useSkin } from '@/theme/useSkin';

/** Scene-motion classes are identical in both skins; the pastel module provides them. */
const drawStyles = pastelStyles;

/*
 * Pastel landscape illustrations (viewBox 400×320). The Pokémon artwork stands
 * on top, roughly centered, so scenes keep their detail near the edges and the
 * horizon low and calm.
 */

type Particles =
  'snow' | 'bubbles' | 'fireflies' | 'embers' | 'stars' | 'petals' | 'sparkles' | null;

interface SceneSpec {
  sky: [string, string];
  particles: Particles;
  draw: (ids: { glow: string }) => ReactNode;
}

const cloud = (x: number, y: number, s = 1, key?: string | number) => (
  <g key={key} className={drawStyles.cloud} transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="0" rx="26" ry="11" fill="#fff" />
    <circle cx="-10" cy="-6" r="11" fill="#fff" />
    <circle cx="8" cy="-9" r="14" fill="#fff" />
  </g>
);

const sun = (cx: number, cy: number, r: number, glowId: string, color = '#ffeaa6') => (
  <g>
    <circle cx={cx} cy={cy} r={r * 2.4} fill={`url(#${glowId})`} />
    <circle cx={cx} cy={cy} r={r} fill={color} />
  </g>
);

const roundTree = (x: number, y: number, s: number, fill: string, key: number) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-3" y="0" width="6" height="16" rx="3" fill="#b99a7c" />
    <circle cx="0" cy="-8" r="14" fill={fill} />
    <circle cx="-9" cy="0" r="9" fill={fill} />
    <circle cx="9" cy="0" r="9" fill={fill} />
  </g>
);

const pine = (x: number, y: number, s: number, fill: string, key: number, snow = false) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2.5" y="12" width="5" height="8" rx="2" fill="#b99a7c" />
    <path d="M0 -26 L14 0 H6 L16 14 H-16 L-6 0 H-14 Z" fill={fill} strokeLinejoin="round" />
    {snow && <path d="M0 -26 L7 -13 H-7 Z" fill="#fff" />}
  </g>
);

const SCENES: Record<Biome, SceneSpec> = {
  grassland: {
    sky: ['#dcf0fb', '#f5fbf1'],
    particles: 'petals',
    draw: ({ glow }) => (
      <>
        {sun(320, 70, 22, glow)}
        {cloud(80, 70, 1)}
        {cloud(250, 50, 0.7)}
        <path d="M0 230 Q100 190 200 215 T400 205 V320 H0Z" fill="#cfe9c5" />
        <path d="M0 260 Q120 228 230 250 T400 240 V320 H0Z" fill="#b6dca8" />
        {[30, 70, 340, 370, 110, 300].map((x, i) => (
          <g key={x} transform={`translate(${x} ${268 + (i % 3) * 10})`}>
            <circle r="3.4" fill={['#fff', '#ffe08a', '#f7c6d6'][i % 3]} />
            <circle r="1.3" fill="#f5b942" />
          </g>
        ))}
      </>
    ),
  },
  forest: {
    sky: ['#dff1e3', '#f4faef'],
    particles: 'fireflies',
    draw: ({ glow }) => (
      <>
        {sun(90, 60, 18, glow)}
        {[20, 60, 100, 300, 340, 380].map((x, i) =>
          roundTree(x, 205 - (i % 2) * 12, 1.5, '#bcdcb3', i),
        )}
        <path d="M0 240 Q200 215 400 240 V320 H0Z" fill="#c4e2b8" />
        {[10, 55, 345, 392].map((x, i) => roundTree(x, 250 + (i % 2) * 6, 1.9, '#9fcd96', i + 10))}
        <path d="M0 275 Q200 255 400 275 V320 H0Z" fill="#a9d49b" />
      </>
    ),
  },
  mountain: {
    sky: ['#dfeefb', '#f6f9fd'],
    particles: null,
    draw: ({ glow }) => (
      <>
        {sun(330, 60, 18, glow)}
        {cloud(70, 60, 0.9)}
        <path d="M-20 240 L80 110 L150 190 L230 90 L330 200 L420 140 V320 H-20Z" fill="#cdd8ec" />
        <path
          d="M80 110 L100 136 L88 132 L72 140 L62 134Z M230 90 L254 122 L238 116 L222 126 L210 116Z"
          fill="#fff"
        />
        <path d="M-20 260 L60 190 L140 250 L260 180 L420 250 V320 H-20Z" fill="#b9cbe2" />
        <path d="M0 270 Q200 240 400 270 V320 H0Z" fill="#c4e2bd" />
      </>
    ),
  },
  cave: {
    sky: ['#d8d2e9', '#eee9f5'],
    particles: 'sparkles',
    draw: () => (
      <>
        <path
          d="M0 0 H400 V320 H0Z M40 320 Q40 90 200 70 Q360 90 360 320Z"
          fill="#c4bcdc"
          fillRule="evenodd"
        />
        {[70, 120, 170, 240, 290, 330].map((x, i) => (
          <path
            key={x}
            d={`M${x - 9} ${78 + (i % 3) * 6} L${x} ${112 + (i % 2) * 20} L${x + 9} ${78 + (i % 3) * 6}Z`}
            fill="#c4bcdc"
          />
        ))}
        <path d="M0 280 Q200 255 400 280 V320 H0Z" fill="#b5acd2" />
        {[
          [60, 270, '#bfe3f2'],
          [345, 266, '#f3c9e0'],
          [320, 276, '#d6f0c9'],
        ].map(([x, y, c]) => (
          <path
            key={`${x}`}
            className={drawStyles.crystal}
            d={`M${x} ${y} l8 -22 l8 22 z`}
            fill={c as string}
          />
        ))}
      </>
    ),
  },
  sea: {
    sky: ['#d6ecfa', '#effafe'],
    particles: 'bubbles',
    draw: ({ glow }) => (
      <>
        {sun(320, 70, 20, glow)}
        {cloud(90, 60, 0.9)}
        <path d="M0 200 H400 V320 H0Z" fill="#bfe3f3" />
        <path
          className={drawStyles.wave}
          d="M-40 225 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V320 H-40Z"
          fill="#a6d6ec"
        />
        <path
          className={`${drawStyles.wave} ${drawStyles.waveSlow}`}
          d="M-40 260 q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V320 H-40Z"
          fill="#8cc8e2"
        />
      </>
    ),
  },
  'waters-edge': {
    sky: ['#dcf0fb', '#f4fbf6'],
    particles: 'fireflies',
    draw: ({ glow }) => (
      <>
        {sun(80, 66, 18, glow)}
        {cloud(300, 60, 0.8)}
        <path d="M0 215 Q200 190 400 215 V320 H0Z" fill="#cfe7c9" />
        <ellipse cx="200" cy="262" rx="230" ry="34" fill="#b9e0ef" />
        <ellipse
          className={drawStyles.ripple}
          cx="130"
          cy="262"
          rx="40"
          ry="5"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          opacity="0.7"
        />
        <g fill="#a6d39b">
          <ellipse cx="90" cy="270" rx="16" ry="5" />
          <ellipse cx="310" cy="258" rx="13" ry="4" />
        </g>
        <circle cx="94" cy="268" r="3" fill="#f7c6d6" />
        {[20, 30, 40, 362, 374, 386].map((x, i) => (
          <path
            key={x}
            d={`M${x} 300 Q${x + 3} ${260 - (i % 3) * 8} ${x + (i % 2 ? 6 : -4)} ${244 - (i % 3) * 8}`}
            stroke="#8fc286"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
        ))}
        <path d="M0 295 Q200 282 400 295 V320 H0Z" fill="#b6dca8" />
      </>
    ),
  },
  urban: {
    sky: ['#fbefe0', '#fbf8f2'],
    particles: null,
    draw: ({ glow }) => (
      <>
        {sun(320, 80, 20, glow, '#ffd9a8')}
        {cloud(90, 60, 0.8)}
        {(
          [
            [10, 150, 46],
            [60, 120, 40],
            [104, 170, 36],
            [262, 140, 44],
            [310, 110, 38],
            [352, 160, 48],
          ] as const
        ).map(([x, y, w], i) => (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={w}
              height={320 - y}
              rx="6"
              fill={i % 2 ? '#d7dcea' : '#cfd6e6'}
            />
            {Array.from({ length: 4 }, (_, r) => (
              <g key={r} fill="#fff4cf" opacity="0.9">
                <rect x={x + 8} y={y + 14 + r * 22} width="8" height="10" rx="2" />
                <rect x={x + w - 16} y={y + 14 + r * 22} width="8" height="10" rx="2" />
              </g>
            ))}
          </g>
        ))}
        <rect x="0" y="282" width="400" height="38" fill="#c9d3c2" />
      </>
    ),
  },
  'rough-terrain': {
    sky: ['#fcecd8', '#fff8ee'],
    particles: null,
    draw: ({ glow }) => (
      <>
        {sun(300, 76, 24, glow, '#ffd98f')}
        <path d="M-20 230 L40 180 H90 L120 230Z M300 230 L330 170 H380 L420 230Z" fill="#e9c9a3" />
        <path d="M0 240 Q100 215 200 238 T400 232 V320 H0Z" fill="#f3dcb2" />
        <path d="M0 275 Q130 250 260 272 T400 266 V320 H0Z" fill="#ebcf9b" />
        {[50, 350].map((x) => (
          <g key={x} fill="#a8cf9a">
            <rect x={x - 5} y="232" width="10" height="44" rx="5" />
            <rect x={x - 18} y="246" width="8" height="18" rx="4" />
            <rect x={x + 10} y="240" width="8" height="16" rx="4" />
          </g>
        ))}
      </>
    ),
  },
  rare: {
    sky: ['#e6ddf9', '#fbf0f7'],
    particles: 'sparkles',
    draw: () => (
      <>
        <path
          className={drawStyles.aurora}
          d="M-20 120 Q100 70 200 110 T420 90 V150 Q300 170 200 140 T-20 170Z"
          fill="#d6f3e3"
          opacity="0.8"
        />
        <path
          className={`${drawStyles.aurora} ${drawStyles.auroraSlow}`}
          d="M-20 90 Q120 40 220 80 T420 60 V100 Q300 130 200 100 T-20 130Z"
          fill="#cfe6fb"
          opacity="0.7"
        />
        <circle cx="320" cy="60" r="14" fill="#fffaf0" />
        <path d="M0 255 Q200 220 400 255 V320 H0Z" fill="#dcd2f2" />
        <path d="M0 285 Q200 262 400 285 V320 H0Z" fill="#cbbfea" />
      </>
    ),
  },
  snow: {
    sky: ['#e3eef9', '#f8fbfe'],
    particles: 'snow',
    draw: () => (
      <>
        {cloud(90, 60, 1)}
        {cloud(300, 50, 0.8)}
        <path d="M0 225 Q120 190 220 220 T400 210 V320 H0Z" fill="#eef4fa" />
        {[30, 70, 335, 375].map((x, i) => pine(x, 222 - (i % 2) * 8, 1.4, '#a9cbbf', i, true))}
        <path d="M0 262 Q140 236 260 258 T400 250 V320 H0Z" fill="#ffffff" />
        <path d="M0 292 Q200 275 400 292 V320 H0Z" fill="#e8f0f8" />
      </>
    ),
  },
  volcano: {
    sky: ['#fde3d6', '#fff4ec'],
    particles: 'embers',
    draw: () => (
      <>
        {cloud(110, 70, 0.9)}
        <g className={drawStyles.smoke} fill="#f1ddd5">
          <circle cx="300" cy="80" r="18" />
          <circle cx="318" cy="62" r="14" />
          <circle cx="286" cy="58" r="12" />
        </g>
        <path d="M200 260 L270 120 Q300 108 330 120 L420 260Z" fill="#e3bfae" />
        <path
          d="M270 120 Q300 108 330 120 L320 140 Q312 132 304 146 Q296 132 286 144 Q280 132 276 138Z"
          fill="#f7a57d"
        />
        <path d="M0 250 Q120 228 240 250 T400 246 V320 H0Z" fill="#ead2c4" />
        <path d="M0 284 Q200 266 400 284 V320 H0Z" fill="#dfc1b0" />
      </>
    ),
  },
  night: {
    sky: ['#c8c4ea', '#e9e6f7'],
    particles: 'stars',
    draw: ({ glow }) => (
      <>
        <circle cx="320" cy="70" r="40" fill={`url(#${glow})`} />
        <path d="M332 52 a22 22 0 1 0 6 34 a17 17 0 1 1 -6 -34z" fill="#fff8e0" />
        <path d="M0 240 Q110 205 220 232 T400 222 V320 H0Z" fill="#b9b4dd" />
        {[40, 82, 340, 380].map((x, i) => pine(x, 238 - (i % 2) * 8, 1.4, '#a7a1d3', i))}
        <path d="M0 278 Q200 252 400 278 V320 H0Z" fill="#a9a3d4" />
      </>
    ),
  },
  sky: {
    sky: ['#cfe7fa', '#f2f9fe'],
    particles: null,
    draw: ({ glow }) => (
      <>
        {sun(330, 64, 20, glow)}
        {cloud(70, 70, 1.1, 'a')}
        {cloud(230, 40, 0.7, 'b')}
        {cloud(360, 150, 0.9, 'c')}
        {cloud(40, 170, 0.8, 'd')}
        <g fill="#fff">
          {[0, 60, 120, 180, 240, 300, 360].map((x, i) => (
            <circle key={x} cx={x + 20} cy={292 - (i % 2) * 8} r={34 + (i % 3) * 6} />
          ))}
          <rect x="0" y="292" width="400" height="30" />
        </g>
      </>
    ),
  },
};

/** Deterministic pseudo-random positions for particles. */
const PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  x: (i * 83 + 17) % 100,
  y: (i * 47 + 11) % 70,
  d: (i * 0.37) % 4,
}));

/** Raster size of the pixelated scene (400×320 viewBox ÷ 4). */
const RASTER_W = 100;
const RASTER_H = 80;

/**
 * Draws the vector scene onto a tiny canvas which CSS then scales up with
 * `image-rendering: pixelated`, giving the illustration a chunky pixel look.
 * Leaves the SVG visible if anything fails (e.g. no canvas support).
 */
function usePixelRaster(
  svgRef: RefObject<SVGSVGElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  key: string,
  enabled: boolean,
) {
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    setReady(false);
    if (!enabled) return;
    const svg = svgRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!svg || !canvas || !ctx || typeof URL.createObjectURL !== 'function') return;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('width', String(RASTER_W));
    clone.setAttribute('height', String(RASTER_H));
    clone.setAttribute('preserveAspectRatio', 'none');
    clone.setAttribute('shape-rendering', 'crispEdges');
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: 'image/svg+xml',
    });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    let cancelled = false;
    img.onload = () => {
      if (cancelled) return;
      ctx.clearRect(0, 0, RASTER_W, RASTER_H);
      ctx.drawImage(img, 0, 0, RASTER_W, RASTER_H);
      setReady(true);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
    return () => {
      cancelled = true;
    };
  }, [svgRef, canvasRef, key, enabled]);

  return ready;
}

export function HabitatScene({ biome, className }: { biome: Biome; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const spec = SCENES[biome];
  const ids = { glow: `glow-${uid}` };
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { skin } = useSkin();
  const pixelated = skin === 'pixel';
  const styles = pixelated ? pixelStyles : pastelStyles;
  const rasterized = usePixelRaster(svgRef, canvasRef, biome, pixelated);

  return (
    <div
      className={`${styles.scene} ${rasterized ? styles.rasterized : ''} ${className ?? ''}`}
      aria-hidden="true"
    >
      {pixelated && (
        <canvas ref={canvasRef} width={RASTER_W} height={RASTER_H} className={styles.canvas} />
      )}
      <svg
        ref={svgRef}
        viewBox="0 0 400 320"
        preserveAspectRatio="xMidYMax slice"
        className={styles.svg}
      >
        <defs>
          <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={spec.sky[0]} />
            <stop offset="1" stopColor={spec.sky[1]} />
          </linearGradient>
          <radialGradient id={ids.glow}>
            <stop offset="0" stopColor="#fff6d0" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff6d0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="320" fill={`url(#sky-${uid})`} />
        {spec.draw(ids)}
      </svg>
      {spec.particles && (
        <div className={`${styles.particles} ${styles[spec.particles]}`}>
          {PARTICLES.map((p, i) => (
            <span
              key={i}
              style={
                { left: `${p.x}%`, top: `${p.y}%`, '--d': `${p.d}s`, '--i': i } as CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
