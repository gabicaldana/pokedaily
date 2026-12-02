import type { CSSProperties } from 'react';
import type { Pokemon } from '@/domain/models';
import { STAT_LABELS } from '@/lib/i18n';
import pastelStyles from './StatBars.pastel.module.css';
import pixelStyles from './StatBars.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

/** Highest base stat among all Pokémon is 255 (Blissey HP / Shuckle defenses). */
const MAX_STAT = 255;

export function StatBars({ stats }: { stats: Pokemon['stats'] }) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const total = stats.reduce((sum, s) => sum + s.base, 0);
  return (
    <dl className={styles.list}>
      {stats.map((s) => (
        <div key={s.name} className={styles.row}>
          <dt className={styles.label}>{STAT_LABELS[s.name]}</dt>
          <dd className={styles.value}>
            <span className={styles.number}>{s.base}</span>
            <span
              className={styles.track}
              role="meter"
              aria-valuemin={0}
              aria-valuemax={MAX_STAT}
              aria-valuenow={s.base}
              aria-label={STAT_LABELS[s.name]}
            >
              <span
                className={`${styles.fill} ${styles[s.name]}`}
                style={{ '--pct': `${Math.min(100, (s.base / MAX_STAT) * 100)}%` } as CSSProperties}
              />
            </span>
          </dd>
        </div>
      ))}
      <div className={`${styles.row} ${styles.totalRow}`}>
        <dt className={styles.label}>Total</dt>
        <dd className={styles.value}>
          <span className={styles.number}>{total}</span>
        </dd>
      </div>
    </dl>
  );
}
