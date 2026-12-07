import { useMemo, useState, type CSSProperties } from 'react';
import type { Pokemon, Species } from '@/domain/models';
import { resolveHabitat } from '@/domain/habitat';
import { TYPE_COLORS } from '@/domain/typeColors';
import { formatDexNumber } from '@/lib/format';
import { Button } from '@/components/ui/primitives';
import { PixelIcon } from '@/components/ui/PixelIcon';
import { PokemonArtwork } from '@/features/pokemon/PokemonArtwork';
import { RarityBadge, TypeBadges } from '@/features/pokemon/badges';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import { HabitatChips } from '@/features/habitat/HabitatChips';
import styles from './DailyHero.pixel.module.css';

interface Props {
  pokemon: Pokemon;
  species: Species;
  revealed: boolean;
  revealing: boolean;
  onReveal: () => void;
}

const SPARKLES = Array.from({ length: 8 }, (_, i) => i);

/**
 * The daily Pokémon on a handheld-style screen: a silhouette on the green LCD
 * until revealed, then the sprite standing in its (pixelated) habitat.
 */
export function DailyHeroPixel({ pokemon, species, revealed, revealing, onReveal }: Props) {
  // Animate only when the reveal happens in this session (not on later visits).
  const [animate, setAnimate] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const primary = TYPE_COLORS[pokemon.types[0] ?? 'normal'];
  const habitat = useMemo(
    () => resolveHabitat(species.habitat, pokemon.types),
    [species.habitat, pokemon.types],
  );

  const handleReveal = () => {
    setAnimate(true);
    onReveal();
  };

  return (
    <section
      className={`${styles.hero} ${revealed ? styles.revealed : styles.hidden} ${animate ? styles.animate : ''}`}
      style={{ '--tint-bg': primary.bg, '--tint-ink': primary.ink } as CSSProperties}
      aria-live="polite"
    >
      <div className={styles.screen}>
        {revealed && <HabitatScene biome={habitat.biome} className={styles.scene} />}

        <span className={styles.screenLabel} aria-hidden="true">
          {revealed ? formatDexNumber(pokemon.id) : 'Nº ???'}
        </span>

        {animate && (
          <div className={styles.sparkles} aria-hidden="true">
            {SPARKLES.map((i) => (
              <span key={i} className={styles.sparkle} style={{ '--i': i } as CSSProperties}>
                <PixelIcon name="sparkle" size={i % 2 ? 16 : 32} />
              </span>
            ))}
          </div>
        )}

        <div className={`${styles.art} ${imageReady ? styles.artReady : ''}`}>
          {/* Same animated game sprite as the Pokémon's sheet (also as the silhouette). */}
          <PokemonArtwork
            pokemon={pokemon}
            animated
            decorative={!revealed}
            onLoad={() => setImageReady(true)}
          />
        </div>
      </div>

      {revealed ? (
        <div className={styles.identity}>
          <h2 className={styles.name}>{pokemon.displayName}</h2>
          {species.category && (
            <p className={styles.category} lang={species.category.lang}>
              {species.category.text}
            </p>
          )}
          <div className={styles.badges}>
            <TypeBadges types={pokemon.types} />
            <RarityBadge
              captureRate={species.captureRate}
              legendary={species.legendary}
              mythical={species.mythical}
            />
            <HabitatChips
              habitat={habitat}
              rawHabitat={species.habitat}
              generation={species.generation}
            />
          </div>
        </div>
      ) : (
        <div className={styles.identity}>
          <p className={styles.hint}>Quem é esse Pokémon?</p>
          <Button onClick={handleReveal} disabled={revealing} className={styles.revealButton}>
            <PixelIcon name="ball" size={32} />
            Revelar
          </Button>
        </div>
      )}
    </section>
  );
}
