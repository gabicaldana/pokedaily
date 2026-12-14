import type { CSSProperties } from 'react';
import styles from './SparkleBurst.module.css';

/** Where each sparkle flies to, as [dx, dy] in px from the burst's centre. */
export type SparklePoints = readonly (readonly [number, number])[];

/** The burst at the end of an evolution. */
const EVOLUTION_SPARKLES: SparklePoints = [
  [-96, -60],
  [0, -112],
  [96, -60],
  [-110, 30],
  [110, 30],
  [-56, 96],
  [56, 96],
];

interface Props {
  /** Pixel skin: square crosses moving in steps; classic: soft four-point stars. */
  pixel: boolean;
  /** When the burst starts, in ms after mounting. */
  delay?: number;
  points?: SparklePoints;
  /** Positions the burst's centre (it is absolutely positioned, with no size). */
  className?: string;
}

/**
 * Sparkles thrown out from one point, once. Decorative; hidden when the device asks for
 * reduced motion.
 */
export function SparkleBurst({ pixel, delay = 0, points = EVOLUTION_SPARKLES, className }: Props) {
  return (
    <span
      className={`${styles.burst} ${pixel ? styles.pixel : styles.soft} ${className ?? ''}`}
      style={{ '--delay': `${delay}ms` } as CSSProperties}
      aria-hidden="true"
    >
      {points.map(([dx, dy], i) => (
        <span
          key={i}
          className={styles.sparkle}
          style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--i': i } as CSSProperties}
        />
      ))}
    </span>
  );
}
