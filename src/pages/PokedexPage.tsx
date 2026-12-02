import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/states';

/** Placeholder — the personal Pokédex (collection, captured/favorites, filters) is Stage 6. */
export function PokedexPage() {
  return (
    <>
      <PageHeader title="Minha Pokédex" />
      <EmptyState icon="book" title="Em construção">
        Em breve você verá aqui todos os Pokémon que já descobriu, poderá marcar capturados e favoritos e
        acompanhar seu progresso.
      </EmptyState>
    </>
  );
}
