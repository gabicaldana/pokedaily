import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { alphaBounds, deviceScale } from './spriteCrop';

interface Props {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  /** Largest zoom allowed, in CSS pixels (keeps tiny Pokémon from becoming giant blocks). */
  maxScale?: number;
  /** Wait until the box is near the viewport before downloading (long grids). */
  lazy?: boolean;
  onLoad?: () => void;
  /** Called when the image can't be loaded or read (e.g. CORS); caller falls back. */
  onError?: () => void;
}

const currentDpr = () => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);

/**
 * Draws a game sprite trimmed to its visible pixels and scaled to fill the parent box.
 * The zoom is a whole number of DEVICE pixels and the canvas is painted at the screen's
 * real resolution, so every art pixel is an identical square — no stretched or squashed
 * rows, even on phones with fractional pixel ratios.
 */
export function CroppedSprite({
  src,
  alt,
  className,
  style,
  maxScale = 8,
  lazy = false,
  onLoad,
  onError,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** The trimmed sprite at native size. */
  const [sprite, setSprite] = useState<HTMLCanvasElement | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0, dpr: 1 });
  const [near, setNear] = useState(!lazy);
  const callbacks = useRef({ onLoad, onError });
  callbacks.current = { onLoad, onError };

  // Track the space available (and the pixel ratio, which changes with zoom/monitor).
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight, dpr: currentDpr() });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (near || !el) return;
    if (typeof IntersectionObserver === 'undefined') return setNear(true);
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setNear(true),
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  // Load the image and keep only its visible pixels.
  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    setSprite(null);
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
        const trimmed = document.createElement('canvas');
        trimmed.width = b.w;
        trimmed.height = b.h;
        trimmed.getContext('2d')?.drawImage(scratch, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
        setSprite(trimmed);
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
  }, [src, near]);

  const scale =
    sprite && box.w > 0
      ? deviceScale({ w: sprite.width, h: sprite.height }, box, box.dpr, maxScale)
      : 0;

  // Paint at device resolution with nearest-neighbour scaling.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !sprite || !scale) return;
    canvas.width = sprite.width * scale;
    canvas.height = sprite.height * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);
  }, [sprite, scale]);

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', ...style }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        style={{
          width: sprite ? (sprite.width * scale) / box.dpr : 0,
          height: sprite ? (sprite.height * scale) / box.dpr : 0,
          visibility: scale ? 'visible' : 'hidden',
        }}
      />
    </div>
  );
}
