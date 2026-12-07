import { useEffect, useId, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { BALL_COLORS } from '@/domain/ballColors';
import type { Pokemon } from '@/domain/models';
import { PixelSprite } from '@/components/pixel/PixelSprite';
import { POKEBALL_SPRITE, SPRITE_PALETTE } from '@/components/pixel/sprites';
import { useSkin } from '@/theme/useSkin';
import styles from './capture.module.css';

/** Whole sequence length (ms); the overlay closes itself after it. */
const DURATION = 5400;

/** Stars thrown out by the final "click", as [dx, dy] in px. */
const STARS: readonly [number, number][] = [
  [-58, -34],
  [0, -64],
  [58, -34],
  [-44, 22],
  [44, 22],
];

const TOP_ROWS = POKEBALL_SPRITE.slice(0, 8);
const BOTTOM_ROWS = POKEBALL_SPRITE.slice(8);

function PixelBall() {
  return (
    <span className={styles.ballArt}>
      <PixelSprite map={TOP_ROWS} palette={SPRITE_PALETTE} size={64} className={styles.ballTop} />
      <PixelSprite
        map={BOTTOM_ROWS}
        palette={SPRITE_PALETTE}
        size={64}
        className={styles.ballBottom}
      />
    </span>
  );
}

/**
 * One half of the soft ball. Both halves draw the whole ball (r = 18, centred on the
 * seam) and the viewBox keeps only their own half, so band and button line up exactly.
 */
function SoftBallHalf({ half, id }: { half: 'top' | 'bottom'; id: string }) {
  const top = half === 'top';
  const cy = top ? 20 : 0;
  const fill = `${id}-${half}`;
  return (
    <svg
      className={top ? styles.ballTop : styles.ballBottom}
      viewBox={top ? '-1 -1 42 21' : '-1 0 42 21'}
      width="64"
      height="32"
      aria-hidden="true"
    >
      <defs>
        {top ? (
          <radialGradient id={fill} cx="0.32" cy="0.28" r="0.9">
            <stop offset="0" stopColor="var(--ball-top-light)" />
            <stop offset="0.55" stopColor="var(--ball-top)" />
            <stop offset="1" stopColor="var(--ball-top-dark)" stopOpacity="0.85" />
          </radialGradient>
        ) : (
          <radialGradient id={fill} cx="0.35" cy="0.1" r="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#fbf8f0" />
            <stop offset="1" stopColor="#e6dfcd" />
          </radialGradient>
        )}
      </defs>
      {/* body */}
      <circle cx="20" cy={cy} r="18" fill={`url(#${fill})`} />
      {/* soft band across the seam */}
      <rect x="2" y={top ? 17.2 : 0} width="36" height="2.8" fill="var(--ball-top-dark)" />
      {/* outline */}
      <circle cx="20" cy={cy} r="18" fill="none" stroke="var(--ball-top-dark)" strokeWidth="2" />
      {/* button: ring, white face, tiny tinted centre */}
      <circle cx="20" cy={cy} r="6.4" fill="var(--ball-top-dark)" />
      <circle cx="20" cy={cy} r="4.4" fill="#fffdf6" />
      <circle cx="20" cy={cy} r="2" fill="var(--ball-top-light)" />
      {top && (
        <>
          {/* shine */}
          <ellipse
            cx="11.5"
            cy="9"
            rx="4.6"
            ry="2.5"
            fill="#fff"
            opacity="0.7"
            transform="rotate(-38 11.5 9)"
          />
          <circle cx="17.6" cy="4.6" r="1.3" fill="#fff" opacity="0.75" />
        </>
      )}
    </svg>
  );
}

function SoftBall() {
  const id = useId();
  return (
    <span className={styles.ballArt}>
      <SoftBallHalf half="top" id={id} />
      <SoftBallHalf half="bottom" id={id} />
    </span>
  );
}

interface Props {
  pokemon: Pick<Pokemon, 'displayName' | 'types' | 'artworkUrl' | 'spriteUrl' | 'animatedUrl'>;
  onDone: () => void;
}

/**
 * Full-screen capture moment: a ball in the colours of the Pokémon's main type is
 * thrown, opens, the Pokémon turns into light and goes in, the ball wobbles three
 * times and clicks shut. Tap anywhere (or Esc) to skip.
 */
export function CaptureAnimation({ pokemon, onDone }: Props) {
  const { skin } = useSkin();
  const pixel = skin === 'pixel';
  const ball = BALL_COLORS[pokemon.types[0] ?? 'normal'];
  const image = pixel
    ? (pokemon.animatedUrl ?? pokemon.spriteUrl)
    : (pokemon.artworkUrl ?? pokemon.spriteUrl);
  const [imgWidth, setImgWidth] = useState<number>();

  useEffect(() => {
    const timer = window.setTimeout(onDone, DURATION);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDone();
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  return createPortal(
    <div
      className={`${styles.overlay} ${pixel ? styles.pixel : styles.soft}`}
      onClick={onDone}
      style={
        {
          '--ball-top': ball.base,
          '--ball-top-light': ball.light,
          '--ball-top-dark': ball.dark,
          '--duration': `${DURATION}ms`,
        } as CSSProperties
      }
    >
      <div className={styles.stage} aria-hidden="true">
        <span className={styles.ground} />
        {image && (
          <span className={styles.monSlot}>
            <img
              className={styles.mon}
              src={image}
              alt=""
              draggable={false}
              // Pixel sprites at exactly 2× so every art pixel stays square.
              style={pixel && imgWidth ? { width: imgWidth * 2 } : undefined}
              onLoad={(e) => pixel && setImgWidth(e.currentTarget.naturalWidth)}
            />
          </span>
        )}
        <span className={styles.ballPath}>
          <span className={styles.burst} />
          <span className={styles.ballSpin}>
            <span className={styles.ballWobble}>{pixel ? <PixelBall /> : <SoftBall />}</span>
          </span>
          {STARS.map(([dx, dy], i) => (
            <span
              key={i}
              className={styles.star}
              style={{ '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties}
            />
          ))}
        </span>
      </div>
      <p className={`${styles.message} ${pixel ? styles.pixelDialog : ''}`} role="status">
        {pokemon.displayName} foi capturado!
      </p>
    </div>,
    document.body,
  );
}
