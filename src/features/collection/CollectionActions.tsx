import { useCallback, useState } from 'react';
import type { CaptureOutcome } from '@/domain/capture';
import type { Pokemon } from '@/domain/models';
import { Icon } from '@/components/ui/Icon';
import { GENDER_LABELS } from '@/lib/i18n';
import { CaptureAnimation } from './capture/CaptureAnimation';
import { CaptureReward } from './capture/CaptureReward';
import { useCapture, useDiscovered, useUpdateCollectionEntry } from './queries';
import { useDexStyles } from './useDexStyles';

/** "Capturado" and "Favorito" toggles for a Pokémon the user has already discovered. */
export function CollectionActions({ pokemon }: { pokemon: Pokemon }) {
  const { id: pokemonId, displayName: name } = pokemon;
  const styles = useDexStyles();
  const discovered = useDiscovered().data;
  const update = useUpdateCollectionEntry();
  const capture = useCapture();
  const [celebrating, setCelebrating] = useState(false);
  const [reward, setReward] = useState<CaptureOutcome | null>(null);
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

  const gender = entry.captured ? entry.gender : undefined;

  return (
    <>
      <div className={styles.actions} role="group" aria-label="Minha Pokédex">
        <button
          type="button"
          className={`${styles.action} ${styles.actionCapture}`}
          aria-pressed={entry.captured}
          onClick={() => {
            if (entry.captured) {
              setReward(null);
              update.mutate({ entry, flags: { captured: false } });
              return;
            }
            setCelebrating(true);
            capture.mutate(entry, { onSuccess: setReward });
          }}
        >
          <Icon name="ball" size={32} />
          {entry.captured ? 'Capturado' : 'Capturar'}
          {gender && <Icon name={gender} size={16} label={GENDER_LABELS[gender]} />}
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
      {!celebrating && reward && (
        <CaptureReward
          name={name}
          gender={reward.gender}
          item={reward.item}
          onClose={() => setReward(null)}
        />
      )}
    </>
  );
}
