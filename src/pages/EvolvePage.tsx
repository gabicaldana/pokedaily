import { useNavigate, useParams } from 'react-router-dom';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import { EvolveScreen } from '@/features/evolution/EvolveScreen';
import pastelStyles from './PokemonDetailPage.pastel.module.css';
import pixelStyles from './PokemonDetailPage.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

/** /pokemon/:id/evoluir: the ways a captured Pokémon can evolve, and evolving it. */
export function EvolvePage() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const params = useParams();
  const navigate = useNavigate();
  const id = Number(params.id);
  const valid = Number.isInteger(id) && getIndexEntry(id) !== undefined;

  const back = (
    <button
      type="button"
      className={styles.back}
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(`/pokemon/${id}`))}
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

  return (
    <>
      <PageHeader leading={back} eyebrow="Evoluir" title={speciesName(id)} />
      <EvolveScreen pokemonId={id} />
    </>
  );
}
