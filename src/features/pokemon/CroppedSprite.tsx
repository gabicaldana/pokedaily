import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { alphaBounds, integerScale, type Bounds } from './spriteCrop';

interface Props {
  src: string;
  alt: string;
  className?: string;
  /** Largest zoom allowed (keeps tiny Pokémon from becoming giant blocks). */
  maxScale?: number;
  onLoad?: () => void;
  /** Called when the image can't be loaded or read (e.g. CORS); caller falls back. */
  onError?: () => void;
}

/**
 * Draws a game sprite trimmed to its visible pixels and scaled by the largest
 * integer factor that fits the parent box, so the Pokémon fills the stage while
 * every pixel stays square and crisp.
 */
export function CroppedSprite({ src, alt, className, maxScale = 8, onLoad, onError }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const callbacks = useRef({ onLoad, onError });
  callbacks.current = { onLoad, onError };

  // Track the space available for the sprite.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load, find the visible pixels and paint them at native size.
  useEffect(() => {
    let cancelled = false;
    setBounds(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      try {
        const scratch = document.createElement('canvas');
        scratch.width = img.naturalWidth;
        scratch.height = img.naturalHeight;
        const sctx = scratch.getContext('2d', { willReadFrequently: true });
        if (!sctx) throw new Error('no 2d context');
        sctx.drawImage(img, 0, 0);
        const { data } = sctx.getImageData(0, 0, scratch.width, scratch.height);
        const b = alphaBounds(data, scratch.width, scratch.height) ?? {
          x: 0,
          y: 0,
          w: scratch.width,
          h: scratch.height,
        };
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) throw new Error('no canvas');
        canvas.width = b.w;
        canvas.height = b.h;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(scratch, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
        setBounds(b);
        callbacks.current.onLoad?.();
      } catch {
        callbacks.current.onError?.();
      }
    };
    img.onerror = () => !cancelled && callbacks.current.onError?.();
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  const scale = bounds && box.w > 0 ? integerScale(bounds, box, maxScale) : 0;

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        style={{
          width: bounds ? bounds.w * scale : 0,
          height: bounds ? bounds.h * scale : 0,
          imageRendering: 'pixelated',
          visibility: scale ? 'visible' : 'hidden',
        }}
      />
    </div>
  );
}
