import { useMemo } from 'react';
import { dayEntry } from '@/domain/extraDraws';
import { historyByMonth, historyStreaks } from '@/domain/history';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button, ButtonLink, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import { useCollection, useDiscovered, useHistory } from '@/features/collection/queries';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { HistoryList } from '@/features/history/HistoryList';
import { HistorySummary } from '@/features/history/HistorySummary';
import { useHistoryStyles } from '@/features/history/useHistoryStyles';

export function HistoryPage() {
  const styles = useHistoryStyles();
  const history = useHistory();
  const collection = useCollection();
  const todayKey = useTodayKey();
  const discovered = useDiscovered().data;
  const metIds = useMemo(() => new Set(discovered?.map((e) => e.pokemonId)), [discovered]);

  const view = useMemo(() => {
    if (!history.data) return null;
    const today = dayEntry(history.data, todayKey);
    return {
      months: historyByMonth(history.data, todayKey),
      streaks: historyStreaks(history.data, todayKey),
      revealedToday: Boolean(today?.revealedAt),
      // No entry yet means the draw hasn't happened: the Today page will make it.
      todayPending: !today?.revealedAt,
    };
  }, [history.data, todayKey]);

  if (history.isError || collection.isError) {
    return (
      <>
        <PageHeader title="Histórico" />
        <EmptyState icon="cloud" title="Não deu para abrir seu histórico">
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

  if (!view || !collection.data) {
    return (
      <>
        <PageHeader title="Histórico" />
        <div className={styles.page} aria-busy="true">
          <Skeleton height={130} />
          <Skeleton height={80} />
          <Skeleton height={80} />
          <Skeleton height={80} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Histórico" />
      <div className={styles.page}>
        {view.months.length === 0 ? (
          <EmptyState icon="calendar" title="Seu histórico está vazio">
            <p>Cada Pokémon do dia que você revelar fica guardado aqui.</p>
            <ButtonLink to="/" className={styles.emptyAction}>
              Ver o Pokémon de hoje
            </ButtonLink>
          </EmptyState>
        ) : (
          <>
            <HistorySummary streaks={view.streaks} revealedToday={view.revealedToday} />
            {view.todayPending && (
              <ButtonLink to="/" variant="soft" className={styles.todayPending}>
                <Icon name="ball" size={32} />
                Revelar o Pokémon de hoje
              </ButtonLink>
            )}
            <HistoryList
              months={view.months}
              todayKey={todayKey}
              collection={collection.data}
              metIds={metIds}
            />
          </>
        )}
      </div>
    </>
  );
}
