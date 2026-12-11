import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/primitives';
import { artworkUrl, spriteUrl } from '@/features/pokemon/spriteUrls';
import { useSkin } from '@/theme/useSkin';
import { flickerKeyframes, flickerTimes } from './flicker';
import styles from './evolveAnimation.module.css';

/*
 * Timelines (ms from opening), matching evolveAnimation.module.css.
 * Pixel: the Pokémon turns white (700), the two silhouettes swap faster and faster
 * (1100–4100), a flash (4100), the new one in colour with sparkles (4300).
 * Classic: a glow grows around it (500–2600), it fades up (2600), the new art zooms
 * in (2900) with sparkles (3100).
 */
const PIXEL = { total: 4800, final: 4600, flickerFrom: 1100, flickerTo: 4100 };
const SOFT = { final: 3700 };
/** Reduced motion: a plain crossfade. */
const CALM_FINAL = 900;

/** Sparkles thrown out at the end, as [dx, dy] in px. */
const SPARKLES: readonly [number, number][] = [
  [-96, -60],
  [0, -112],
  [96, -60],
  [-110, 30],
  [110, 30],
  [-56, 96],
  [56, 96],
];

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

interface Props {
  from: number;
  to: number;
  fromName: string;
  toName: string;
  onDone: () => void;
}

/**
 * Full-screen evolution moment, one look per skin. "Pular" (or Esc) leaves right away;
 * at the end, "Continuar" does.
 */
export function EvolveAnimation({ from, to, fromName, toName, onDone }: Props) {
  const { skin } = useSkin();
  const pixel = skin === 'pixel';
  const calm = reducedMotion();
  const [finished, setFinished] = useState(false);
  const fromRef = useRef<HTMLSpanElement>(null);
  const toRef = useRef<HTMLSpanElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const [widths, setWidths] = useState<Record<string, number>>({});

  useEffect(() => {
    const final = calm ? CALM_FINAL : pixel ? PIXEL.final : SOFT.final;
    const timer = window.setTimeout(() => setFinished(true), final);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDone();
    window.addEventListener('keydown', onKey);
    skipRef.current?.focus();
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [calm, pixel, onDone]);

  // Pixel skin: the two silhouettes swap faster and faster.
  useEffect(() => {
    if (!pixel || calm) return;
    const times = flickerTimes(PIXEL.flickerFrom, PIXEL.flickerTo);
    const timing: KeyframeAnimationOptions = { duration: PIXEL.total, fill: 'forwards' };
    const animations = [
      fromRef.current?.animate?.(flickerKeyframes(times, PIXEL.total, true), timing),
      toRef.current?.animate?.(flickerKeyframes(times, PIXEL.total, false), timing),
    ];
    return () => animations.forEach((a) => a?.cancel());
  }, [pixel, calm]);

  useEffect(() => {
    if (finished) continueRef.current?.focus();
  }, [finished]);

  const src = pixel ? spriteUrl : artworkUrl;
  const image = (id: number, className: string | undefined) => (
    <img
      className={className}
      src={src(id)}
      alt=""
      draggable={false}
      // Pixel sprites at exactly 2× so every art pixel stays square.
      style={pixel && widths[id] ? { width: widths[id] * 2 } : undefined}
      onLoad={(e) => {
        const width = e.currentTarget.naturalWidth;
        if (pixel) setWidths((w) => ({ ...w, [id]: width }));
      }}
    />
  );

  return createPortal(
    <div
      className={`${styles.overlay} ${pixel ? styles.pixel : styles.soft}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Evolução de ${fromName}`}
    >
      <div className={styles.stage} aria-hidden="true">
        <span className={styles.halo} />
        <span className={styles.slot}>
          <span ref={fromRef} className={styles.fromWrap}>
            {image(from, styles.fromImg)}
          </span>
          <span ref={toRef} className={styles.toWrap}>
            {image(to, styles.toImg)}
          </span>
        </span>
        {SPARKLES.map(([dx, dy], i) => (
          <span
            key={i}
            className={styles.sparkle}
            style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--i': i } as CSSProperties}
          />
        ))}
      </div>
      <span className={styles.flash} aria-hidden="true" />

      <div className={styles.footer}>
        {finished ? (
          <>
            <p className={`${styles.message} ${pixel ? styles.pixelDialog : ''}`} role="status">
              Seu {fromName} evoluiu para {toName}!
            </p>
            <Button ref={continueRef} onClick={onDone}>
              Continuar
            </Button>
          </>
        ) : (
          <>
            <p className={`${styles.message} ${pixel ? styles.pixelDialog : ''}`}>
              {fromName} está evoluindo…
            </p>
            <Button ref={skipRef} variant="soft" onClick={onDone}>
              Pular
            </Button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
