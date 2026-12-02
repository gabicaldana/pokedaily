import { useState } from 'react';
import type { Pokemon } from '@/domain/models';
import { PixelIcon } from '@/components/ui/PixelIcon';
import styles from './PokemonArtwork.module.css';

interface Props {
  pokemon: Pick<Pokemon, 'displayName' | 'artworkUrl' | 'spriteUrl'>;
  /** `pixel` prefers the in-game sprite (scaled crisp); `art` prefers official artwork. */
  variant?: 'pixel' | 'art';
  className?: string;
  /** Hide the image from assistive tech (e.g. while it is still a silhouette). */
  decorative?: boolean;
  onLoad?: () => void;
}

/** Game sprite or official artwork (each falls back to the other), then a placeholder. */
export function PokemonArtwork({
  pokemon,
  variant = 'pixel',
  className,
  decorative,
  onLoad,
}: Props) {
  const ordered =
    variant === 'pixel'
      ? [pokemon.spriteUrl, pokemon.artworkUrl]
      : [pokemon.artworkUrl, pokemon.spriteUrl];
  const sources = ordered.filter((s): s is string => Boolean(s));
  const [attempt, setAttempt] = useState(0);
  const src = sources[attempt];

  if (!src) {
    return (
      <div
        className={`${styles.placeholder} ${className ?? ''}`}
        role="img"
        aria-label="Imagem indisponível"
      >
        <PixelIcon name="egg" size={96} />
      </div>
    );
  }

  const isSprite = src === pokemon.spriteUrl;
  return (
    <img
      key={src}
      src={src}
      alt={decorative ? '' : `${isSprite ? 'Sprite' : 'Arte'} de ${pokemon.displayName}`}
      className={`${styles.image} ${isSprite ? styles.sprite : ''} ${className ?? ''}`}
      draggable={false}
      onLoad={onLoad}
      onError={() => setAttempt((a) => a + 1)}
    />
  );
}
