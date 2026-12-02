import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { PixelSprite } from '@/components/pixel/PixelSprite';
import { POKEBALL_SPRITE } from '@/components/pixel/sprites';
import styles from './Logo.pixel.module.css';

export type BallVariant = 'green' | 'teal' | 'classic';

const BALL_COLORS: Record<BallVariant, [base: string, light: string, dark: string]> = {
  green: ['var(--brand-500)', 'var(--brand-300)', 'var(--brand-700)'],
  teal: ['var(--accent-400)', 'var(--accent-200)', '#2f6d72'],
  classic: ['var(--red-500)', '#f08a72', '#9c3326'],
};

export function PokeBallMark({
  size = 32,
  variant = 'green',
  className,
}: {
  size?: number;
  variant?: BallVariant;
  className?: string;
}) {
  const [base, light, dark] = BALL_COLORS[variant];
  return (
    <PixelSprite
      map={POKEBALL_SPRITE}
      size={size}
      className={className}
      style={
        {
          color: 'var(--ink)',
          '--ball-top': base,
          '--ball-top-light': light,
          '--ball-top-dark': dark,
        } as CSSProperties
      }
    />
  );
}

export function LogoArt({
  variant = 'green',
  size = 32,
}: {
  variant?: BallVariant;
  size?: number;
}) {
  return (
    <span className={styles.art}>
      <PokeBallMark size={size} variant={variant} className={styles.mark} />
      <span className={styles.word}>
        Poké<span className={styles.secondary}>Daily</span>
      </span>
    </span>
  );
}

export function Logo() {
  return (
    <Link to="/" className={styles.logo} aria-label="PokéDaily, ir para o início">
      <LogoArt />
    </Link>
  );
}
