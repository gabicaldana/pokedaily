import type { CSSProperties } from 'react';
import type { PokemonType } from '@/domain/models';
import { rarityTier, type RarityTier } from '@/domain/rarity';
import { TYPE_COLORS } from '@/domain/typeColors';
import { RARITY_LABELS, TYPE_LABELS } from '@/lib/i18n';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useSkin } from '@/theme/useSkin';
import pastelStyles from './badges.pastel.module.css';
import pixelStyles from './badges.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

export function TypeBadge({ type, size = 'md' }: { type: PokemonType; size?: 'sm' | 'md' }) {
  const colors = TYPE_COLORS[type];
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });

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
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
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
/** Pixel skin: rarity as 1–5 stars, like a game's quality/difficulty meter. */
const RARITY_STARS: Record<RarityTier, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  'very-rare': 4,
  legendary: 5,
  mythical: 5,
};

/** Pastel skin: one symbol per tier. */
const RARITY_ICON: Record<RarityTier, IconName> = {
  common: 'flower',
  uncommon: 'clover',
  rare: 'gem',
  'very-rare': 'star',
  legendary: 'crown',
  mythical: 'sparkles',
};

export function RarityBadge(props: { captureRate: number; legendary: boolean; mythical: boolean }) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const { skin } = useSkin();
  const tier = rarityTier(props);
  const filled = RARITY_STARS[tier];
  return (
    <span
      className={`${styles.rarity} ${styles[`rarity-${tier}`]}`}
      title={`Taxa de captura: ${props.captureRate}/255`}
    >
      {skin === 'pixel' ? (
        <span className={styles.stars} aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Icon
              key={i}
              name="star"
              size={16}
              className={i < filled ? undefined : styles.starOff}
            />
          ))}
        </span>
      ) : (
        <Icon name={RARITY_ICON[tier]} size={24} />
      )}
      {RARITY_LABELS[tier]}
    </span>
  );
}
