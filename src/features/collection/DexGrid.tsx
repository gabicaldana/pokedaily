import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { DexSlot } from '@/domain/collection';
import { isPokemonType } from '@/domain/models';
import { TYPE_COLORS } from '@/domain/typeColors';
import { TYPE_LABELS } from '@/lib/i18n';
import { formatDexNumber } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import { useSkin } from '@/theme/useSkin';
import { CroppedSprite } from '@/features/pokemon/CroppedSprite';
import { useDexStyles } from './useDexStyles';

const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

/** Pixel skin: game sprite trimmed and zoomed by whole device pixels (never stretched). */
function PixelCardSprite({ id }: { id: number }) {
  const styles = useDexStyles();
  const [failed, setFailed] = useState(false);
  const src = `${SPRITES}/${id}.png`;
  if (failed) {
    return (
      <img
        className={styles.cardSpriteFallback}
        src={src}
        alt=""
        loading="lazy"
        draggable={false}
      />
    );
  }
  return (
    <CroppedSprite
      src={src}
      alt=""
      lazy
      maxScale={3}
      className={styles.cardSprite}
      onError={() => setFailed(true)}
    />
  );
}

function DexCard({ slot }: { slot: DexSlot }) {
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
          {skin === 'pixel' ? (
            <PixelCardSprite id={species.id} />
          ) : (
            <img
              src={`${SPRITES}/other/official-artwork/${species.id}.png`}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          )}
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
        {(entry.captured || entry.favorite) && (
          <span className={styles.cardBadges}>
            {entry.captured && <Icon name="ball" size={16} label="Capturado" />}
            {entry.favorite && <Icon name="heart" size={16} label="Favorito" />}
          </span>
        )}
      </Link>
    </li>
  );
}

export function DexGrid({ slots }: { slots: DexSlot[] }) {
  const styles = useDexStyles();
  return (
    <ul className={styles.grid}>
      {slots.map((slot) => (
        <DexCard key={slot.species.id} slot={slot} />
      ))}
    </ul>
  );
}
