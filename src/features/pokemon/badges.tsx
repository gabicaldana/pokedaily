import type { CSSProperties } from 'react';
import type { PokemonType } from '@/domain/models';
import { rarityTier, type RarityTier } from '@/domain/rarity';
import { TYPE_COLORS } from '@/domain/typeColors';
import { RARITY_LABELS, TYPE_LABELS } from '@/lib/i18n';
import { CuteIcon, type CuteIconName } from '@/components/ui/CuteIcon';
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

const RARITY_ICON: Record<RarityTier, CuteIconName> = {
  common: 'flower',
  uncommon: 'clover',
  rare: 'gem',
  'very-rare': 'star',
  legendary: 'crown',
  mythical: 'sparkles',
};

export function RarityBadge(props: { captureRate: number; legendary: boolean; mythical: boolean }) {
  const tier = rarityTier(props);
  return (
    <span
      className={`${styles.rarity} ${styles[`rarity-${tier}`]}`}
      title={`Taxa de captura: ${props.captureRate}/255`}
    >
      <CuteIcon name={RARITY_ICON[tier]} size={18} />
      {RARITY_LABELS[tier]}
    </span>
  );
}
