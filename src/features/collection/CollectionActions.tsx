import { useCallback, useState } from 'react';
import type { Pokemon } from '@/domain/models';
import { Icon } from '@/components/ui/Icon';
import { CaptureAnimation } from './capture/CaptureAnimation';
import { useDiscovered, useUpdateCollectionEntry } from './queries';
import { useDexStyles } from './useDexStyles';

/** "Capturado" and "Favorito" toggles for a Pokémon the user has already discovered. */
export function CollectionActions({ pokemon }: { pokemon: Pokemon }) {
  const { id: pokemonId, displayName: name } = pokemon;
  const styles = useDexStyles();
  const discovered = useDiscovered().data;
  const update = useUpdateCollectionEntry();
  const [celebrating, setCelebrating] = useState(false);
  const endCelebration = useCallback(() => setCelebrating(false), []);
  if (!discovered) return null;

  const entry = discovered.find((e) => e.pokemonId === pokemonId);
  if (!entry) {
    return (
      <p className={styles.notDiscovered}>
        {name} ainda não está na sua Pokédex. Ele entra quando aparecer como seu Pokémon do dia e
        você revelá-lo no mesmo dia.
      </p>
    );
  }

  return (
    <div className={styles.actions} role="group" aria-label="Minha Pokédex">
      <button
        type="button"
        className={`${styles.action} ${styles.actionCapture}`}
        aria-pressed={entry.captured}
        onClick={() => {
          if (!entry.captured) setCelebrating(true);
          update.mutate({ entry, flags: { captured: !entry.captured } });
        }}
      >
        <Icon name="ball" size={32} />
        {entry.captured ? 'Capturado' : 'Capturar'}
      </button>
      <button
        type="button"
        className={`${styles.action} ${styles.actionFavorite}`}
        aria-pressed={entry.favorite}
        onClick={() => update.mutate({ entry, flags: { favorite: !entry.favorite } })}
      >
        <Icon name="heart" size={32} />
        {entry.favorite ? 'Favorito' : 'Favoritar'}
      </button>
      {celebrating && <CaptureAnimation pokemon={pokemon} onDone={endCelebration} />}
    </div>
  );
}
