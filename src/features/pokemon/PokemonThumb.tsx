import { useState } from 'react';
import { useSkin } from '@/theme/useSkin';
import { CroppedSprite } from './CroppedSprite';

const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

interface Props {
  id: number;
  /** Square box in CSS px the picture must fit in. */
  size: number;
  /** Largest zoom for pixel sprites, in CSS px per art pixel. */
  maxScale?: number;
}

/**
 * Small Pokémon picture for lists and grids, loaded lazily (no PokéAPI call needed).
 * Pixel skin: the game sprite, trimmed and zoomed by whole device pixels.
 * Classic skin: the official artwork.
 */
export function PokemonThumb({ id, size, maxScale = 3 }: Props) {
  const { skin } = useSkin();
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };

  if (skin !== 'pixel') {
    return (
      <img
        src={`${SPRITES}/other/official-artwork/${id}.png`}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        style={{ ...box, objectFit: 'contain' }}
      />
    );
  }

  const src = `${SPRITES}/${id}.png`;
  if (failed) {
    // Sprite couldn't be read (CORS): plain image at its native size, never resampled.
    return (
      <span style={{ ...box, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
        <img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          style={{ maxWidth: 'none', imageRendering: 'pixelated' }}
        />
      </span>
    );
  }
  return (
    <CroppedSprite
      src={src}
      alt=""
      lazy
      maxScale={maxScale}
      style={box}
      onError={() => setFailed(true)}
    />
  );
}
