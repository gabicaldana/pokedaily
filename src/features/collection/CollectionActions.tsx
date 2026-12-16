import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CaptureOutcome } from '@/domain/capture';
import { evolutionContext } from '@/domain/companion';
import { evolveOptions, recaptureBlock } from '@/domain/evolve';
import type { CollectionEntry, Pokemon } from '@/domain/models';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { Icon } from '@/components/ui/Icon';
import { formatDateKey } from '@/lib/date';
import { bondDaysLabel, GENDER_LABELS } from '@/lib/i18n';
import { useChooseCompanion, useCompanion } from '@/features/companion/queries';
import { useHour } from '@/features/evolution/queries';
import { CaptureAnimation } from './capture/CaptureAnimation';
import { CaptureReward } from './capture/CaptureReward';
import {
  useCapture,
  useCollection,
  useDiscovered,
  useEvolutions,
  usePurchases,
  useHistory,
  useUpdateCollectionEntry,
} from './queries';
import { useDexStyles } from './useDexStyles';

/**
 * "Capturado" and "Favorito" toggles for a Pokémon the user has already discovered, and
 * "Companheiro" and "Evoluir" once it is captured.
 */
export function CollectionActions({ pokemon }: { pokemon: Pokemon }) {
  const { id: pokemonId, displayName: name } = pokemon;
  const styles = useDexStyles();
  const discovered = useDiscovered().data;
  const history = useHistory().data;
  const evolutions = useEvolutions().data;
  const update = useUpdateCollectionEntry();
  const capture = useCapture();
  const companion = useCompanion();
  const choose = useChooseCompanion();
  const [celebrating, setCelebrating] = useState(false);
  const [reward, setReward] = useState<CaptureOutcome | null>(null);
  const endCelebration = useCallback(() => setCelebrating(false), []);
  if (!discovered || !history || !evolutions) return null;

  const entry = discovered.find((e) => e.pokemonId === pokemonId);
  if (!entry) {
    return (
      <p className={styles.notDiscovered}>
        {name} ainda não está na sua Pokédex. Ele entra quando aparecer como seu Pokémon do dia e
        você revelá-lo no mesmo dia, ou num encontro extra.
      </p>
    );
  }

  const gender = entry.captured ? entry.gender : undefined;
  const isCompanion = companion?.entry?.pokemonId === pokemonId;
  // A species the user evolved comes back only by meeting a new one.
  const blocked = entry.captured ? undefined : recaptureBlock(pokemonId, history, evolutions);

  return (
    <>
      <div className={styles.actions} role="group" aria-label="Minha Pokédex">
        <button
          type="button"
          className={`${styles.action} ${styles.actionCapture}`}
          aria-pressed={entry.captured}
          disabled={!!blocked}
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
          {gender && <Icon name={gender} size={16} pastelSize={16} label={GENDER_LABELS[gender]} />}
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
        {entry.captured && companion && (
          <button
            type="button"
            className={`${styles.action} ${styles.actionCompanion}`}
            aria-pressed={isCompanion}
            onClick={() => choose.mutate(isCompanion ? null : pokemonId)}
          >
            <Icon name="companion" size={32} />
            <span className={styles.actionLabel}>
              {isCompanion ? 'Seu companheiro' : 'Escolher como companheiro'}
              <span className={styles.actionNote}>{bondDaysLabel(entry.bondDays ?? 0)}</span>
            </span>
          </button>
        )}
        {entry.captured && <EvolveAction entry={entry} />}
        {celebrating && <CaptureAnimation pokemon={pokemon} onDone={endCelebration} />}
      </div>
      {blocked && (
        <p className={styles.notDiscovered}>
          Você evoluiu seu {name}. Para capturar outro, ele precisa aparecer de novo como seu
          Pokémon do dia ou num encontro extra.
        </p>
      )}
      {entry.evolvedFrom && (
        <p className={styles.evolvedFrom}>
          Evoluiu de{' '}
          <Link to={`/pokemon/${entry.evolvedFrom.pokemonId}`}>
            {speciesName(entry.evolvedFrom.pokemonId)}
          </Link>{' '}
          em {formatDateKey(entry.evolvedFrom.dateKey)}.
        </p>
      )}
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

/** Link to the Evolve screen, for a captured Pokémon that has evolutions. */
function EvolveAction({ entry }: { entry: CollectionEntry }) {
  const styles = useDexStyles();
  const history = useHistory().data;
  const collection = useCollection().data;
  const evolutions = useEvolutions().data;
  const purchases = usePurchases().data;
  const hour = useHour();
  if (!history || !collection || !evolutions || !purchases) return null;

  const ctx = evolutionContext(
    entry,
    history,
    collection,
    getIndexEntry,
    hour,
    evolutions,
    purchases,
  );
  const options = evolveOptions(entry.pokemonId, ctx, collection);
  if (options.length === 0) return null;
  const ready = options.some((o) => o.canEvolve);

  return (
    <Link
      to={`/pokemon/${entry.pokemonId}/evoluir`}
      className={`${styles.action} ${styles.actionEvolve}`}
      data-ready={ready}
    >
      <Icon name="sparkles" size={32} />
      <span className={styles.actionLabel}>
        Evoluir
        <span className={styles.actionNote}>
          {ready ? 'Pronto para evoluir' : 'Ver o que falta'}
        </span>
      </span>
    </Link>
  );
}
