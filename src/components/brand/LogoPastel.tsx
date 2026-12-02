import { Link } from 'react-router-dom';
import styles from './Logo.pastel.module.css';

export type LogoVariant = 'sprout' | 'sun' | 'seal';

/** Variant shown in the app header. The /marca page (dev only) compares all of them. */
export const DEFAULT_LOGO_VARIANT: LogoVariant = 'sprout';

/** A: green tile with a sprout and a small morning sun. */
export function SproutMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" className={styles.mark}>
      <defs>
        <linearGradient id="logo-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-300)" />
          <stop offset="1" stopColor="var(--brand-500)" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="11" fill="url(#logo-tile)" />
      <circle cx="10.5" cy="10.5" r="3.4" fill="var(--highlight-200)" className={styles.sunDot} />
      <path d="M18 28.5v-9.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18 22c-5.6 0-8.6-3.4-8.6-7.8 5.2 0 8.6 2.6 8.6 7.8z" fill="#fff" />
      <path d="M18 19.4c0-5.6 3.3-8.9 8.8-8.9 0 5.4-3.4 8.9-8.8 8.9z" fill="#fff" opacity="0.88" />
    </svg>
  );
}

/** B: a sun rising behind a soft hill. */
export function SunMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" className={styles.mark}>
      <g
        className={styles.rays}
        stroke="var(--highlight-200)"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <path d="M18 4v3.5M7.5 8.5l2.4 2.4M28.5 8.5l-2.4 2.4M3.5 19h3.2M29.3 19h3.2" />
      </g>
      <circle cx="18" cy="20" r="8" fill="var(--highlight-200)" />
      <path d="M1.5 31c4.5-6.5 10-9 16.5-9s12 2.5 16.5 9z" fill="var(--brand-500)" />
      <path d="M1.5 31c3.5-3.2 8-4.6 12-4.6 4.2 0 6.8 1.4 9 4.6z" fill="var(--brand-300)" />
    </svg>
  );
}

function Leaf() {
  return (
    <svg viewBox="0 0 10 10" className={styles.accentLeaf} aria-hidden="true">
      <path d="M1 9C1 4 4 1 9 1c0 5-3 8-8 8z" fill="var(--brand-500)" />
    </svg>
  );
}

function SunDot() {
  return (
    <svg viewBox="0 0 12 12" className={styles.iDot} aria-hidden="true">
      <circle cx="6" cy="6" r="3" fill="var(--highlight-200)" stroke="#e8b93a" strokeWidth="0.8" />
    </svg>
  );
}

export function LogoArt({ variant }: { variant: LogoVariant }) {
  switch (variant) {
    case 'sprout':
      return (
        <span className={`${styles.art} ${styles.sprout}`}>
          <SproutMark />
          <span className={styles.word}>
            pok
            <span className={styles.accentHost}>
              e<Leaf />
            </span>
            <span className={styles.secondary}>daily</span>
          </span>
        </span>
      );
    case 'sun':
      return (
        <span className={`${styles.art} ${styles.sun}`}>
          <SunMark />
          <span className={styles.word}>
            poké
            <span className={styles.secondary}>
              da
              <span className={styles.iHost}>
                ı<SunDot />
              </span>
              ly
            </span>
          </span>
        </span>
      );
    case 'seal':
      return (
        <span className={`${styles.art} ${styles.seal}`}>
          <svg viewBox="0 0 24 24" className={styles.sealStar} aria-hidden="true">
            <path d="M12 2.5l2.3 6.4 6.7.3-5.3 4.1 1.9 6.5L12 16l-5.6 3.8 1.9-6.5L3 9.2l6.7-.3z" />
          </svg>
          <span className={styles.word}>
            poké<span className={styles.secondary}>daily</span>
          </span>
        </span>
      );
  }
}

export function Logo({ variant = DEFAULT_LOGO_VARIANT }: { variant?: LogoVariant }) {
  return (
    <Link to="/" className={styles.logo} aria-label="PokéDaily, ir para o início">
      <LogoArt variant={variant} />
    </Link>
  );
}
