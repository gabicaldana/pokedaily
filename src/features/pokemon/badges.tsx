import type { CSSProperties } from 'react';
import type { PokemonType } from '@/domain/models';
import { rarityTier, type RarityTier } from '@/domain/rarity';
import { TYPE_COLORS } from '@/domain/typeColors';
import { RARITY_LABELS, TYPE_LABELS } from '@/lib/i18n';
import { PixelIcon } from '@/components/ui/PixelIcon';
import styles from './badges.module.css';

export function TypeBadge({ type, size = 'md' }: { type: PokemonType; size?: 'sm' | 'md' }) {
  const colors = TYPE_COLORS[type];
  return (
    <span
      className={`${styles.badge} ${styles[size]}`}
      style={{ '--badge-bg': colors.bg, '--badge-ink': colors.ink } as CSSProperties}
    >
      <span className={styles.dot} aria-hidden="true" />
      {TYPE_LABELS[type]}
    </span>
  );
}

export function TypeBadges({ types, size }: { types: PokemonType[]; size?: 'sm' | 'md' }) {
  return (
    <ul className={styles.list} aria-label="Tipos">
      {types.map((t) => (
        <li key={t}>
          <TypeBadge type={t} size={size} />
        </li>
      ))}
    </ul>
  );
}

/** Rarity as a row of pixel stars (1–5), like a game's difficulty meter. */
const RARITY_STARS: Record<RarityTier, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  'very-rare': 4,
  legendary: 5,
  mythical: 5,
};

export function RarityBadge(props: { captureRate: number; legendary: boolean; mythical: boolean }) {
  const tier = rarityTier(props);
  const filled = RARITY_STARS[tier];
  return (
    <span
      className={`${styles.rarity} ${styles[`rarity-${tier}`]}`}
      title={`Taxa de captura: ${props.captureRate}/255`}
    >
      <span className={styles.stars} aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <PixelIcon
            key={i}
            name="star"
            size={12}
            tint={i < filled ? undefined : 'var(--paper-2)'}
            className={i < filled ? undefined : styles.starOff}
          />
        ))}
      </span>
      {RARITY_LABELS[tier]}
    </span>
  );
}
