import { useMemo, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { buildCuriosities } from '@/domain/curiosities';
import { getIndexEntry } from '@/domain/speciesIndex';
import { TYPE_COLORS } from '@/domain/typeColors';
import { formatDexNumber } from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, Skeleton } from '@/components/ui/primitives';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import { useSkin } from '@/theme/useSkin';
import { PokemonArtwork } from '@/features/pokemon/PokemonArtwork';
import { RarityBadge, TypeBadges } from '@/features/pokemon/badges';
import { CuriosityList, FlavorTextCard, QuickFacts } from '@/features/pokemon/InfoCards';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import { HabitatChips } from '@/features/habitat/HabitatChips';
import { resolveHabitat } from '@/domain/habitat';
import { StatBars } from '@/features/pokemon/StatBars';
import { usePokemon, useSpecies } from '@/features/pokemon/queries';
import { TypeMatchups } from '@/features/pokemon/details/TypeMatchups';
import { AbilityList } from '@/features/pokemon/details/AbilityList';
import { EvolutionChain } from '@/features/pokemon/details/EvolutionChain';
import { MoveList } from '@/features/pokemon/details/MoveList';
import { GameEntries } from '@/features/pokemon/details/GameEntries';
import { CollectionActions } from '@/features/collection/CollectionActions';
import pastelStyles from './PokemonDetailPage.pastel.module.css';
import pixelStyles from './PokemonDetailPage.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

/** Full Pokémon page: overview, battle data, evolution line, moves and game texts. */
export function PokemonDetailPage() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const { skin } = useSkin();
  const params = useParams();
  const navigate = useNavigate();
  const id = Number(params.id);
  const valid = Number.isInteger(id) && getIndexEntry(id) !== undefined;

  const pokemon = usePokemon(valid ? id : undefined);
  const species = useSpecies(valid ? id : undefined);
  const curiosities = useMemo(
    () => (pokemon.data && species.data ? buildCuriosities(pokemon.data, species.data) : []),
    [pokemon.data, species.data],
  );

  const back = (
    <button
      type="button"
      className={styles.back}
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
      aria-label="Voltar"
    >
      <Icon name="arrow-left" size={32} />
    </button>
  );

  if (!valid) {
    return (
      <>
        <PageHeader leading={back} title="Ops!" />
        <EmptyState icon="search" title="Pokémon não encontrado">
          Esse número não existe na Pokédex.
        </EmptyState>
      </>
    );
  }

  const error = pokemon.error ?? species.error;
  if (error) {
    return (
      <>
        <PageHeader leading={back} title={formatDexNumber(id)} />
        <ErrorState
          error={error}
          onRetry={() => {
            void pokemon.refetch();
            void species.refetch();
          }}
        />
      </>
    );
  }

  if (!pokemon.data || !species.data) {
    return (
      <>
        <PageHeader leading={back} title={formatDexNumber(id)} />
        <div className={styles.loading} aria-busy="true">
          <Skeleton width="100%" height={300} />
          <Skeleton width="100%" height={90} />
          <Skeleton width="100%" height={220} />
        </div>
      </>
    );
  }

  const p = pokemon.data;
  const s = species.data;
  const colors = TYPE_COLORS[p.types[0] ?? 'normal'];
  const habitat = resolveHabitat(s.habitat, p.types);

  return (
    <>
      <PageHeader leading={back} eyebrow={formatDexNumber(p.id)} title={p.displayName} />
      <div className={styles.stack}>
        <section
          className={styles.hero}
          style={{ '--tint-bg': colors.bg, '--tint-glow': colors.glow } as CSSProperties}
        >
          {skin === 'pixel' ? (
            <div className={styles.screen}>
              <HabitatScene biome={habitat.biome} />
              <div className={styles.art}>
                <PokemonArtwork pokemon={p} animated />
              </div>
            </div>
          ) : (
            <>
              <div className={styles.backdrop}>
                <HabitatScene biome={habitat.biome} />
              </div>
              <div className={styles.art}>
                <PokemonArtwork pokemon={p} animated />
              </div>
            </>
          )}
          {s.category && (
            <p className={styles.category} lang={s.category.lang}>
              {s.category.text}
            </p>
          )}
          <TypeBadges types={p.types} />
          <RarityBadge captureRate={s.captureRate} legendary={s.legendary} mythical={s.mythical} />
          <HabitatChips habitat={habitat} rawHabitat={s.habitat} generation={s.generation} />
        </section>

        <CollectionActions pokemonId={p.id} name={p.displayName} />
        <QuickFacts pokemon={p} species={s} />
        <FlavorTextCard text={s.flavorText} />

        <Card>
          <h3 className={styles.heading}>Atributos base</h3>
          <StatBars stats={p.stats} />
        </Card>

        <TypeMatchups types={p.types} />
        <AbilityList abilities={p.abilities} />
        <EvolutionChain chainId={s.evolutionChainId} currentId={p.id} />
        <MoveList key={p.id} learnset={p.learnset} />
        <GameEntries entries={s.gameEntries} />
        <CuriosityList items={curiosities} />
      </div>
    </>
  );
}
