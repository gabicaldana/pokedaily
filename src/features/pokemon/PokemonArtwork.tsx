import { useState } from 'react';
import type { Pokemon } from '@/domain/models';
import { Icon } from '@/components/ui/Icon';
import { useSkin, useSkinStyles } from '@/theme/useSkin';
import { AnimatedSprite } from './AnimatedSprite';
import { CroppedSprite } from './CroppedSprite';
import pastelStyles from './PokemonArtwork.pastel.module.css';
import pixelStyles from './PokemonArtwork.pixel.module.css';

interface Props {
  pokemon: Pick<Pokemon, 'displayName' | 'artworkUrl' | 'spriteUrl'> & {
    animatedUrl?: string | null;
  };
  /**
   * `pixel` prefers the in-game sprite, trimmed and scaled crisp to fill the box;
   * `art` prefers the official artwork. Defaults to the active skin.
   */
  variant?: 'pixel' | 'art';
  className?: string;
  /** Hide the image from assistive tech (e.g. while it is still a silhouette). */
  decorative?: boolean;
  onLoad?: () => void;
  /** Pixel mode: prefer the animated sprite (falls back to the still one). */
  animated?: boolean;
}

/** Game sprite or official artwork (each falls back to the other), then a placeholder. */
export function PokemonArtwork({
  pokemon,
  variant,
  className,
  decorative,
  onLoad,
  animated,
}: Props) {
  const { skin } = useSkin();
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const mode = variant ?? (skin === 'pixel' ? 'pixel' : 'art');
  const ordered =
    mode === 'pixel'
      ? [animated ? pokemon.animatedUrl : null, pokemon.spriteUrl, pokemon.artworkUrl]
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
        <Icon name="egg" size={96} />
      </div>
    );
  }

  if (src === pokemon.animatedUrl) {
    return (
      <AnimatedSprite
        key={src}
        src={src}
        alt={decorative ? '' : `Sprite animado de ${pokemon.displayName}`}
        className={`${styles.image} ${className ?? ''}`}
        onLoad={onLoad}
        onError={() => setAttempt((a) => a + 1)}
      />
    );
  }

  const isSprite = src === pokemon.spriteUrl;
  const alt = decorative ? '' : `${isSprite ? 'Sprite' : 'Arte'} de ${pokemon.displayName}`;

  if (isSprite && mode === 'pixel') {
    return (
      <CroppedSprite
        key={src}
        src={src}
        alt={alt}
        className={`${styles.image} ${className ?? ''}`}
        onLoad={onLoad}
        onError={() => setAttempt((a) => a + 1)}
      />
    );
  }

  return (
    <img
      key={src}
      src={src}
      alt={alt}
      className={`${styles.image} ${isSprite ? (styles.sprite ?? '') : ''} ${className ?? ''}`}
      draggable={false}
      onLoad={onLoad}
      onError={() => setAttempt((a) => a + 1)}
    />
  );
}
