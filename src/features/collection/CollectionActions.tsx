import { Icon } from '@/components/ui/Icon';
import { useDiscovered, useUpdateCollectionEntry } from './queries';
import { useDexStyles } from './useDexStyles';

/** "Capturado" and "Favorito" toggles for a Pokémon the user has already discovered. */
export function CollectionActions({ pokemonId, name }: { pokemonId: number; name: string }) {
  const styles = useDexStyles();
  const discovered = useDiscovered().data;
  const update = useUpdateCollectionEntry();
  if (!discovered) return null;

  const entry = discovered.find((e) => e.pokemonId === pokemonId);
  if (!entry) {
    return (
      <p className={styles.notDiscovered}>
        {name} ainda não apareceu como seu Pokémon do dia, então não está na sua Pokédex.
      </p>
    );
  }

  return (
    <div className={styles.actions} role="group" aria-label="Minha Pokédex">
      <button
        type="button"
        className={`${styles.action} ${styles.actionCapture}`}
        aria-pressed={entry.captured}
        onClick={() => update.mutate({ entry, flags: { captured: !entry.captured } })}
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
    </div>
  );
}
