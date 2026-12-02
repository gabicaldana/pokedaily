import { useMemo } from 'react';
import { buildCuriosities } from '@/domain/curiosities';
import { formatDateKey } from '@/lib/date';
import { PageHeader } from '@/components/ui/PageHeader';
import { ButtonLink, Skeleton } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/states';
import { ArrowRightIcon } from '@/components/ui/icons';
import { DailyHero } from '@/features/daily/DailyHero';
import { useDailyEntry, useRevealDaily } from '@/features/daily/useDailyPokemon';
import { CuriosityList, FlavorTextCard, QuickFacts } from '@/features/pokemon/InfoCards';
import { usePokemon, useSpecies } from '@/features/pokemon/queries';
import styles from './TodayPage.module.css';

const CURIOSITIES_SHOWN = 4;

export function TodayPage() {
  const daily = useDailyEntry();
  const entry = daily.data;
  const pokemon = usePokemon(entry?.pokemonId);
  const species = useSpecies(entry?.pokemonId);
  const reveal = useRevealDaily();

  const curiosities = useMemo(
    () =>
      pokemon.data && species.data
        ? buildCuriosities(pokemon.data, species.data).slice(0, CURIOSITIES_SHOWN)
        : [],
    [pokemon.data, species.data],
  );

  const error = daily.error ?? pokemon.error ?? species.error ?? reveal.error;
  const retry = () => {
    if (daily.error) void daily.refetch();
    if (pokemon.error) void pokemon.refetch();
    if (species.error) void species.refetch();
    reveal.reset();
  };

  const header = (
    <PageHeader
      eyebrow={formatDateKey(daily.dateKey, { weekday: 'short', day: 'numeric', month: 'short' })}
      title="Seu Pokémon de hoje é…"
    />
  );

  if (error) {
    return (
      <>
        {header}
        <ErrorState error={error} onRetry={retry} />
      </>
    );
  }

  if (!entry || !pokemon.data || !species.data) {
    return (
      <>
        {header}
        <TodaySkeleton />
      </>
    );
  }

  const revealed = entry.revealedAt !== null;

  return (
    <>
      {header}
      <div className={styles.stack}>
        <DailyHero
          pokemon={pokemon.data}
          species={species.data}
          revealed={revealed}
          revealing={reveal.isPending}
          onReveal={() => reveal.mutate(entry)}
        />

        {revealed && (
          <div className={styles.details}>
            <QuickFacts pokemon={pokemon.data} species={species.data} />
            <FlavorTextCard text={species.data.flavorText} />
            <CuriosityList items={curiosities} />
            <ButtonLink to={`/pokemon/${pokemon.data.id}`} className={styles.cta}>
              Ver ficha completa
              <ArrowRightIcon width={20} height={20} />
            </ButtonLink>
          </div>
        )}
      </div>
    </>
  );
}

function TodaySkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true" aria-label="Carregando o Pokémon do dia">
      <Skeleton width="min(240px, 66vw)" height="min(240px, 66vw)" radius="50%" />
      <Skeleton width={120} height={36} radius={999} />
      <Skeleton width={180} height={48} radius={999} />
    </div>
  );
}
