import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { DexSlot } from '@/domain/collection';
import { isPokemonType } from '@/domain/models';
import { TYPE_COLORS } from '@/domain/typeColors';
import { TYPE_LABELS } from '@/lib/i18n';
import { formatDexNumber } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import { useSkin } from '@/theme/useSkin';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { useDexStyles } from './useDexStyles';

function DexCard({ slot, companion }: { slot: DexSlot; companion: boolean }) {
  const styles = useDexStyles();
  const { skin } = useSkin();
  const { species, entry, displayName } = slot;

  if (!entry) {
    return (
      <li
        className={`${styles.card} ${styles.cardUnknown}`}
        aria-label={`${formatDexNumber(species.id)}: ainda não descoberto`}
      >
        <span className={styles.cardArt} aria-hidden="true">
          <span className={styles.unknownMark}>?</span>
        </span>
        <span className={styles.cardNo}>{formatDexNumber(species.id)}</span>
        <span className={styles.cardName}>???</span>
      </li>
    );
  }

  const types = species.types.filter(isPokemonType);
  return (
    <li className={styles.card}>
      <Link to={`/pokemon/${species.id}`} className={styles.cardLink}>
        <span className={styles.cardArt}>
          <PokemonThumb id={species.id} size={skin === 'pixel' ? 62 : 68} />
        </span>
        <span className={styles.cardNo}>{formatDexNumber(species.id)}</span>
        <span className={styles.cardName}>{displayName}</span>
        <span
          className={styles.cardTypes}
          aria-label={types.map((t) => TYPE_LABELS[t]).join(' e ')}
        >
          {types.map((t) => (
            <span
              key={t}
              className={styles.typeDot}
              style={
                {
                  '--dot-fill': TYPE_COLORS[t].glow,
                  '--dot-ink': TYPE_COLORS[t].ink,
                } as CSSProperties
              }
            />
          ))}
        </span>
        {(entry.captured || entry.favorite || companion) && (
          <span className={styles.cardBadges}>
            {companion && <Icon name="companion" size={16} pastelSize={16} label="Companheiro" />}
            {entry.captured && <Icon name="ball" size={16} pastelSize={16} label="Capturado" />}
            {entry.favorite && <Icon name="heart" size={16} pastelSize={16} label="Favorito" />}
          </span>
        )}
      </Link>
    </li>
  );
}

/** `companionId`: the companion gets a paw badge. */
export function DexGrid({ slots, companionId }: { slots: DexSlot[]; companionId?: number }) {
  const styles = useDexStyles();
  return (
    <ul className={styles.grid}>
      {slots.map((slot) => (
        <DexCard key={slot.species.id} slot={slot} companion={slot.species.id === companionId} />
      ))}
    </ul>
  );
}
