import { useState } from 'react';
import type { Pokemon } from '@/domain/models';
import { CuteIcon } from '@/components/ui/CuteIcon';
import styles from './PokemonArtwork.module.css';

interface Props {
  pokemon: Pick<Pokemon, 'displayName' | 'artworkUrl' | 'spriteUrl'>;
  className?: string;
  /** Hide the image from assistive tech (e.g. while it is still a silhouette). */
  decorative?: boolean;
  onLoad?: () => void;
}

/** Official artwork, falling back to the game sprite, then to a placeholder. */
export function PokemonArtwork({ pokemon, className, decorative, onLoad }: Props) {
  const sources = [pokemon.artworkUrl, pokemon.spriteUrl].filter((s): s is string => Boolean(s));
  const [attempt, setAttempt] = useState(0);
  const src = sources[attempt];

  if (!src) {
    return (
      <div
        className={`${styles.placeholder} ${className ?? ''}`}
        role="img"
        aria-label="Imagem indisponível"
      >
        <CuteIcon name="egg" size={96} />
      </div>
    );
  }

  return (
    <img
      key={src}
      src={src}
      alt={decorative ? '' : `Arte de ${pokemon.displayName}`}
      className={`${styles.image} ${className ?? ''}`}
      draggable={false}
      onLoad={onLoad}
      onError={() => setAttempt((a) => a + 1)}
    />
  );
}
