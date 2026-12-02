import { PageHeader } from '@/components/ui/PageHeader';
import { ButtonLink } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Página não encontrada" />
      <EmptyState icon="search" title="Você se perdeu na grama alta">
        <ButtonLink to="/" variant="soft">
          Voltar para hoje
        </ButtonLink>
      </EmptyState>
    </>
  );
}
