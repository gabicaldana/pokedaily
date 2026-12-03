import { useLayoutEffect, useRef, useState } from 'react';
import { integerScale } from './spriteCrop';

interface Props {
  src: string;
  alt: string;
  className?: string;
  maxScale?: number;
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * Animated game sprite (GIF, already trimmed to the Pokémon). Like CroppedSprite it is
 * scaled by the largest whole number that fits the box, so pixels stay square; it can't
 * go through a canvas, which would freeze the animation.
 */
export function AnimatedSprite({ src, alt, className, maxScale = 6, onLoad, onError }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);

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

  // Whole-number zoom when the sprite fits; big sprites in small boxes shrink to fit.
  const fit = natural && box.w > 0 ? Math.min(box.w / natural.w, box.h / natural.h) : 0;
  const scale = !natural || !fit ? 0 : fit >= 1 ? integerScale(natural, box, maxScale) : fit;

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        decoding="async"
        onLoad={(e) => {
          const img = e.currentTarget;
          setNatural({ w: img.naturalWidth, h: img.naturalHeight });
          onLoad?.();
        }}
        onError={onError}
        style={{
          width: natural ? natural.w * scale : 0,
          height: natural ? natural.h * scale : 0,
          maxWidth: 'none',
          imageRendering: 'pixelated',
          visibility: scale ? 'visible' : 'hidden',
        }}
      />
    </div>
  );
}
