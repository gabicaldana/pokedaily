import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  dexProgress,
  filterDex,
  type DexFilter,
  type DexSort,
  type DexView,
} from '@/domain/collection';
import { isPokemonType } from '@/domain/models';
import { speciesIndex, TOTAL_SPECIES } from '@/domain/speciesIndex';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button, ButtonLink, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { DexControls } from '@/features/collection/DexControls';
import { DexGrid } from '@/features/collection/DexGrid';
import { DexProgress } from '@/features/collection/DexProgress';
import { CompanionStrip } from '@/features/companion/CompanionStrip';
import { useCompanion } from '@/features/companion/queries';
import { useDiscovered } from '@/features/collection/queries';
import { useDexStyles } from '@/features/collection/useDexStyles';

const VIEWS: readonly DexView[] = ['discovered', 'captured', 'favorites', 'all'];

/** Filters live in the URL, so they survive going to a Pokémon and coming back. */
function useDexFilter(): [DexFilter, (patch: Partial<DexFilter>) => void] {
  const [params, setParams] = useSearchParams();
  const view = params.get('ver') as DexView | null;
  const type = params.get('tipo');
  const filter: DexFilter = {
    view: view && VIEWS.includes(view) ? view : 'discovered',
    query: params.get('busca') ?? '',
    type: type && isPokemonType(type) ? type : null,
    sort: params.get('ordem') === 'recentes' ? 'recent' : 'number',
  };
  const update = (patch: Partial<DexFilter>) => {
    const next = { ...filter, ...patch };
    const p = new URLSearchParams();
    if (next.view !== 'discovered') p.set('ver', next.view);
    if (next.query) p.set('busca', next.query);
    if (next.type) p.set('tipo', next.type);
    if (next.sort === ('recent' satisfies DexSort)) p.set('ordem', 'recentes');
    setParams(p, { replace: true });
  };
  return [filter, update];
}

export function PokedexPage() {
  const styles = useDexStyles();
  const discovered = useDiscovered();
  const [filter, setFilter] = useDexFilter();
  const companionId = useCompanion()?.entry?.pokemonId;

  const slots = useMemo(
    () => (discovered.data ? filterDex(speciesIndex, discovered.data, filter) : []),
    [discovered.data, filter.view, filter.query, filter.type, filter.sort], // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (discovered.isError) {
    return (
      <>
        <PageHeader title="Minha Pokédex" />
        <EmptyState icon="cloud" title="Não deu para abrir sua Pokédex">
          <p>Os dados salvos neste aparelho não puderam ser lidos. Tente recarregar o app.</p>
          <Button
            variant="soft"
            className={styles.emptyAction}
            onClick={() => window.location.reload()}
          >
            Recarregar
          </Button>
        </EmptyState>
      </>
    );
  }

  if (!discovered.data) {
    return (
      <>
        <PageHeader title="Minha Pokédex" />
        <div className={styles.page} aria-busy="true">
          <Skeleton height={110} />
          <Skeleton height={160} />
          <Skeleton height={300} />
        </div>
      </>
    );
  }

  const progress = dexProgress(discovered.data, TOTAL_SPECIES);
  const filtered = filter.query !== '' || filter.type !== null;

  return (
    <>
      <PageHeader title="Minha Pokédex" />
      <div className={styles.page}>
        <DexProgress progress={progress} />
        <CompanionStrip />

        {progress.discovered === 0 && filter.view !== 'all' ? (
          <EmptyState icon="book" title="Sua Pokédex está vazia">
            <p>Revele o Pokémon de hoje para registrar o primeiro.</p>
            <ButtonLink to="/" className={styles.emptyAction}>
              Ver o Pokémon de hoje
            </ButtonLink>
          </EmptyState>
        ) : (
          <>
            <DexControls filter={filter} progress={progress} onChange={setFilter} />
            <p className={styles.resultCount} aria-live="polite">
              {slots.length === 1 ? '1 Pokémon' : `${slots.length} Pokémon`}
            </p>
            {slots.length > 0 ? (
              <DexGrid slots={slots} companionId={companionId} />
            ) : (
              <EmptyState icon="search" title="Nenhum Pokémon encontrado">
                <p>
                  {filter.view === 'captured' && !filtered
                    ? 'Marque um Pokémon como capturado na ficha dele para vê-lo aqui.'
                    : filter.view === 'favorites' && !filtered
                      ? 'Favorite um Pokémon na ficha dele para vê-lo aqui.'
                      : 'Tente outro nome, número ou tipo.'}
                </p>
                {filtered && (
                  <Button
                    variant="soft"
                    className={styles.emptyAction}
                    onClick={() => setFilter({ query: '', type: null })}
                  >
                    Limpar busca e filtro
                  </Button>
                )}
              </EmptyState>
            )}
          </>
        )}
      </div>
    </>
  );
}
