import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { bondDaysLabel } from '@/lib/i18n';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { speciesName } from '@/domain/speciesIndex';
import { CompanionPicker } from './CompanionPicker';
import { useCompanion } from './queries';
import { useCompanionStyles } from './useCompanionStyles';

/** Pokédex: who the companion is, with a button to choose or swap it. */
export function CompanionStrip() {
  const styles = useCompanionStyles();
  const view = useCompanion();
  const [picking, setPicking] = useState(false);
  if (!view || view.captured.length === 0) return null;

  const { entry } = view;
  return (
    <div className={styles.strip}>
      {entry ? (
        <PokemonThumb id={entry.pokemonId} size={40} />
      ) : (
        <Icon name="companion" size={32} />
      )}
      <p className={styles.stripText}>
        {entry ? (
          <>
            <span className={styles.stripLabel}>Companheiro</span>
            <Link to={`/pokemon/${entry.pokemonId}`} className={styles.stripName}>
              {speciesName(entry.pokemonId)}
            </Link>
            <span className={styles.stripDays}>{bondDaysLabel(entry.bondDays ?? 0)}</span>
          </>
        ) : (
          'Você ainda não tem um companheiro.'
        )}
      </p>
      <Button variant="soft" className={styles.stripButton} onClick={() => setPicking(true)}>
        {entry ? 'Trocar' : 'Escolher'}
      </Button>
      {picking && <CompanionPicker onClose={() => setPicking(false)} />}
    </div>
  );
}
