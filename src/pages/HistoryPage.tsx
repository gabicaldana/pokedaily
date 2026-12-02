import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/states';

/** Placeholder — the day-by-day history list is Stage 7. */
export function HistoryPage() {
  return (
    <>
      <PageHeader title="Histórico" />
      <EmptyState icon="calendar" title="Em construção">
        Em breve você poderá rever os Pokémon dos dias anteriores.
      </EmptyState>
    </>
  );
}
