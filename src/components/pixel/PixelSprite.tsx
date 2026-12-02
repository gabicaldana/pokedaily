import type { CSSProperties } from 'react';
import { SPRITE_PALETTE, spriteRuns, type SpriteMap } from './sprites';

interface Props {
  map: SpriteMap;
  /** Colour per map character (defaults to the shared sprite palette). */
  palette?: Record<string, string>;
  /** Rendered width in CSS px (height follows the map's aspect ratio). */
  size?: number;
  /** Colour for `t` pixels. */
  tint?: string;
  className?: string;
  /** Accessible label; omit for decorative sprites. */
  label?: string;
  style?: CSSProperties;
}

/** Renders a pixel-art sprite map as crisp SVG rects (horizontal runs merged). */
export function PixelSprite({
  map,
  palette = SPRITE_PALETTE,
  size = 24,
  tint,
  className,
  label,
  style,
}: Props) {
  const h = map.length;
  const w = map[0]?.length ?? 0;
  return (
    <svg
      width={size}
      height={(size * h) / Math.max(1, w)}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={className}
      style={tint ? ({ ...style, '--sprite-tint': tint } as CSSProperties) : style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {spriteRuns(map).map((r) => (
        <rect
          key={`${r.x}-${r.y}`}
          x={r.x}
          y={r.y}
          width={r.w}
          height={1}
          fill={palette[r.c] ?? 'currentColor'}
        />
      ))}
    </svg>
  );
}
