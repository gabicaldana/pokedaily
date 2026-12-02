import { useMemo, useState, type CSSProperties } from 'react';
import type { Pokemon, Species } from '@/domain/models';
import { resolveHabitat } from '@/domain/habitat';
import { TYPE_COLORS } from '@/domain/typeColors';
import { formatDexNumber } from '@/lib/format';
import { Button } from '@/components/ui/primitives';
import { SparkleIcon } from '@/components/ui/icons';
import { PokemonArtwork } from '@/features/pokemon/PokemonArtwork';
import { RarityBadge, TypeBadges } from '@/features/pokemon/badges';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import { HabitatChips } from '@/features/habitat/HabitatChips';
import styles from './DailyHero.pastel.module.css';

interface Props {
  pokemon: Pokemon;
  species: Species;
  revealed: boolean;
  revealing: boolean;
  onReveal: () => void;
}

const SPARKLES = Array.from({ length: 10 }, (_, i) => i);

export function DailyHeroPastel({ pokemon, species, revealed, revealing, onReveal }: Props) {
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

  const tint = {
    '--tint-bg': primary.bg,
    '--tint-glow': primary.glow,
    '--tint-ink': primary.ink,
  } as CSSProperties;

  return (
    <section
      className={`${styles.hero} ${revealed ? styles.revealed : styles.hidden} ${animate ? styles.animate : ''}`}
      style={tint}
      aria-live="polite"
    >
      <div className={styles.backdrop}>
        {revealed && <HabitatScene biome={habitat.biome} className={styles.scene} />}
      </div>

      <div className={styles.stage}>
        {!revealed && <div className={styles.glow} aria-hidden="true" />}
        {animate && (
          <div className={styles.sparkles} aria-hidden="true">
            {SPARKLES.map((i) => (
              <SparkleIcon
                key={i}
                className={styles.sparkle}
                style={{ '--i': i } as CSSProperties}
              />
            ))}
          </div>
        )}
        <div className={`${styles.art} ${imageReady ? styles.artReady : ''}`}>
          <PokemonArtwork
            pokemon={pokemon}
            decorative={!revealed}
            onLoad={() => setImageReady(true)}
          />
        </div>
      </div>

      {revealed ? (
        <div className={styles.identity}>
          <p className={styles.number}>{formatDexNumber(pokemon.id)}</p>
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
          <p className={styles.mystery} aria-label="Pokémon misterioso">
            ???
          </p>
          <p className={styles.hint}>Quem será esse Pokémon?</p>
          <Button onClick={handleReveal} disabled={revealing} className={styles.revealButton}>
            <SparkleIcon width={18} height={18} />
            Revelar
          </Button>
        </div>
      )}
    </section>
  );
}
