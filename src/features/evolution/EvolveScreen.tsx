import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ButtonLink, Button, Card, Skeleton } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { evolutionContext } from '@/domain/companion';
import { EvolveError, evolveOptions, type EvolveOption } from '@/domain/evolve';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { formatDexNumber } from '@/lib/format';
import { bondDaysLabel, GENDER_LABELS } from '@/lib/i18n';
import { EvolutionConflict } from '@/services/storage/storage';
import { useSkin } from '@/theme/useSkin';
import {
  useCollection,
  useDiscovered,
  useEvolutions,
  useGifts,
  useMissions,
  usePurchases,
  useHistory,
} from '@/features/collection/queries';
import { BondMeter, RequirementTags } from '@/features/companion/EvolutionRequirements';
import { useCompanionState } from '@/features/companion/queries';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { EvolveAnimation } from './EvolveAnimation';
import { EvolveConfirm } from './EvolveConfirm';
import { useEvolve, useHour } from './queries';
import { useEvolveStyles } from './useEvolveStyles';

const errorText = (error: unknown) =>
  error instanceof EvolveError || error instanceof EvolutionConflict
    ? error.message
    : 'Não foi possível evoluir. Tente de novo.';

/** Evolve screen: one card per evolution, its conditions and the "Evoluir" button. */
export function EvolveScreen({ pokemonId }: { pokemonId: number }) {
  const styles = useEvolveStyles();
  const { skin } = useSkin();
  const navigate = useNavigate();
  const history = useHistory().data;
  const collection = useCollection().data;
  const evolutions = useEvolutions().data;
  const purchases = usePurchases().data;
  const missions = useMissions().data;
  const gifts = useGifts().data;
  const companion = useCompanionState().data;
  const discovered = useDiscovered().data;
  const hour = useHour();
  const evolve = useEvolve();
  const [confirming, setConfirming] = useState<EvolveOption | null>(null);
  const [evolved, setEvolved] = useState<{ from: number; to: number } | null>(null);
  const finish = useCallback(() => {
    if (evolved) navigate(`/pokemon/${evolved.to}`, { replace: true });
  }, [evolved, navigate]);

  const name = speciesName(pokemonId);

  // Checked first: once evolved, the Pokémon is no longer captured.
  if (evolved) {
    return (
      <EvolveAnimation
        from={evolved.from}
        to={evolved.to}
        fromName={name}
        toName={speciesName(evolved.to)}
        onDone={finish}
      />
    );
  }

  if (
    !history ||
    !collection ||
    !evolutions ||
    !purchases ||
    !missions ||
    !gifts ||
    !companion ||
    !discovered
  ) {
    return (
      <div className={styles.stack} aria-busy="true">
        <Skeleton width="100%" height={100} />
        <Skeleton width="100%" height={180} />
      </div>
    );
  }

  const entry = collection[pokemonId];
  if (!entry?.captured) {
    return (
      <Card className={styles.stack}>
        <p className={styles.text}>
          Só Pokémon capturados podem evoluir. {name} não está capturado na sua Pokédex.
        </p>
        <ButtonLink variant="soft" to={`/pokemon/${pokemonId}`} className={styles.evolveButton}>
          Ver a ficha de {name}
        </ButtonLink>
      </Card>
    );
  }

  const ctx = evolutionContext(
    entry,
    history,
    collection,
    getIndexEntry,
    hour,
    evolutions,
    purchases,
    missions,
    gifts,
  );
  const options = evolveOptions(pokemonId, ctx, collection);
  const known = new Set(discovered.map((d) => d.pokemonId));
  const label = (id: number) => (known.has(id) ? speciesName(id) : '???');
  const isCompanion = companion.pokemonId === pokemonId;
  const thumb = skin === 'pixel' ? 64 : 68;

  const confirm = () => {
    if (!confirming) return;
    const to = confirming.evolution.to;
    evolve.mutate(
      { from: pokemonId, to },
      {
        onSuccess: () => {
          setConfirming(null);
          setEvolved({ from: pokemonId, to });
        },
      },
    );
  };

  return (
    <div className={styles.stack}>
      <Card className={styles.current}>
        <span className={styles.portrait}>
          <PokemonThumb id={pokemonId} size={thumb} />
        </span>
        <div className={styles.who}>
          <h2 className={styles.name}>
            {name}
            {entry.gender && (
              <Icon
                name={entry.gender}
                size={16}
                pastelSize={16}
                label={GENDER_LABELS[entry.gender]}
              />
            )}
          </h2>
          <p className={styles.days}>{bondDaysLabel(ctx.bondDays)}</p>
          {isCompanion && <p className={styles.hint}>Seu companheiro</p>}
        </div>
      </Card>

      {options.length === 0 ? (
        <Card>
          <p className={styles.text}>{name} não evolui.</p>
        </Card>
      ) : (
        <ul className={styles.options} aria-label="Evoluções">
          {options.map((option) => (
            <OptionCard
              key={option.evolution.to}
              option={option}
              label={label}
              thumb={thumb}
              bondDays={ctx.bondDays}
              isCompanion={isCompanion}
              busy={evolve.isPending}
              onEvolve={() => {
                evolve.reset();
                setConfirming(option);
              }}
            />
          ))}
        </ul>
      )}

      {confirming && (
        <EvolveConfirm
          name={name}
          target={label(confirming.evolution.to)}
          item={confirming.path?.requirement.item}
          bondDays={ctx.bondDays}
          isCompanion={isCompanion}
          busy={evolve.isPending}
          error={evolve.isError ? errorText(evolve.error) : null}
          onConfirm={confirm}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  );
}

interface OptionProps {
  option: EvolveOption;
  label: (id: number) => string;
  thumb: number;
  bondDays: number;
  isCompanion: boolean;
  busy: boolean;
  onEvolve: () => void;
}

function OptionCard({ option, label, thumb, bondDays, isCompanion, busy, onEvolve }: OptionProps) {
  const styles = useEvolveStyles();
  const { evolution, path, onlyFor, targetCaptured, canEvolve } = option;
  const target = label(evolution.to);
  const unknown = target === '???';

  let body;
  if (!path) {
    body = (
      <p className={styles.status}>{onlyFor === 'male' ? 'Só para machos' : 'Só para fêmeas'}</p>
    );
  } else if (targetCaptured) {
    body = (
      <p className={styles.status}>
        Você já tem um {target} capturado. Solte-o para seguir por este caminho.
      </p>
    );
  } else {
    body = (
      <>
        <BondMeter path={path} bondDays={bondDays} />
        <RequirementTags path={path} label={label} />
        {path.daysLeft > 0 && !isCompanion && (
          <p className={styles.hint}>Os dias só contam enquanto ele é seu companheiro.</p>
        )}
        <Button className={styles.evolveButton} disabled={!canEvolve || busy} onClick={onEvolve}>
          <Icon name="sparkles" size={16} />
          {unknown ? 'Evoluir' : `Evoluir em ${target}`}
        </Button>
      </>
    );
  }

  return (
    <li className={path ? styles.option : styles.optionDim}>
      <div className={styles.optionHead}>
        <span className={styles.target}>
          {unknown ? (
            <span className={styles.silhouette}>
              <PokemonThumb id={evolution.to} size={thumb} />
            </span>
          ) : (
            <PokemonThumb id={evolution.to} size={thumb} />
          )}
        </span>
        <div>
          <p className={styles.dex}>{formatDexNumber(evolution.to)}</p>
          <h3 className={styles.targetName}>{target}</h3>
        </div>
      </div>
      {body}
    </li>
  );
}
