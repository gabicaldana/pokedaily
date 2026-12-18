import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink, Card } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { evolutionContext } from '@/domain/companion';
import { evolveOptions } from '@/domain/evolve';
import type { CollectionEntry } from '@/domain/models';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { bondDaysLabel, GENDER_LABELS } from '@/lib/i18n';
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
import { useHour } from '@/features/evolution/queries';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { CompanionPicker } from './CompanionPicker';
import { BondMeter, RequirementTags } from './EvolutionRequirements';
import { useCompanion } from './queries';
import { useCompanionStyles } from './useCompanionStyles';

interface Props {
  todayKey: string;
  /** Today's Pokémon has been revealed. */
  revealed: boolean;
}

/** Today screen: the companion, its bond days and how close it is to evolving. */
export function CompanionCard({ todayKey, revealed }: Props) {
  const styles = useCompanionStyles();
  const { skin } = useSkin();
  const view = useCompanion();
  const [picking, setPicking] = useState(false);
  if (!view) return null;

  const picker = picking && <CompanionPicker onClose={() => setPicking(false)} />;
  const title = (
    <p className={styles.eyebrow}>
      <Icon name="companion" size={16} pastelSize={16} />
      Companheiro
    </p>
  );

  if (view.captured.length === 0) {
    return (
      <Card className={styles.card}>
        {title}
        <p className={styles.text}>
          Capture um Pokémon para escolher seu companheiro. Cada dia em que você revela o Pokémon do
          dia no prazo, ele ganha +1 dia de convivência e fica mais perto de evoluir.
        </p>
      </Card>
    );
  }

  const { entry } = view;
  if (!entry) {
    return (
      <Card className={styles.card}>
        {title}
        <p className={styles.text}>
          Escolha um dos seus Pokémon capturados. Cada dia em que você revela o Pokémon do dia no
          prazo, ele ganha +1 dia de convivência e fica mais perto de evoluir.
        </p>
        <Button className={styles.choose} onClick={() => setPicking(true)}>
          Escolher companheiro
        </Button>
        {picker}
      </Card>
    );
  }

  const name = speciesName(entry.pokemonId);
  const todayLine =
    view.lastBondDay === todayKey
      ? 'O dia de hoje já contou.'
      : revealed
        ? null
        : 'Revele o Pokémon de hoje para ganhar +1 dia.';

  return (
    <Card className={styles.card}>
      <div className={styles.top}>
        {title}
        <Button variant="soft" className={styles.swap} onClick={() => setPicking(true)}>
          Trocar
        </Button>
      </div>
      <div className={styles.head}>
        <Link
          to={`/pokemon/${entry.pokemonId}`}
          className={styles.portrait}
          aria-label={`Ver a ficha de ${name}`}
        >
          <PokemonThumb id={entry.pokemonId} size={skin === 'pixel' ? 64 : 68} />
        </Link>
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
          <p className={styles.days}>{bondDaysLabel(entry.bondDays ?? 0)}</p>
        </div>
      </div>
      {todayLine && <p className={styles.today}>{todayLine}</p>}
      <EvolutionProgress entry={entry} name={name} />
      {picker}
    </Card>
  );
}

/** The closest evolution: bond days as a bar, every other condition as a tag. */
function EvolutionProgress({ entry, name }: { entry: CollectionEntry; name: string }) {
  const styles = useCompanionStyles();
  const history = useHistory().data;
  const collection = useCollection().data;
  const evolutions = useEvolutions().data;
  const purchases = usePurchases().data;
  const missions = useMissions().data;
  const gifts = useGifts().data;
  const discovered = useDiscovered().data;
  const hour = useHour();
  if (!history || !collection || !evolutions || !purchases || !missions || !gifts || !discovered)
    return null;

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
  const options = evolveOptions(entry.pokemonId, ctx, collection);
  const known = new Set(discovered.map((d) => d.pokemonId));
  // Species not discovered yet stay secret, as in the Pokédex.
  const label = (id: number) => (known.has(id) ? speciesName(id) : '???');
  const evolveLink = `/pokemon/${entry.pokemonId}/evoluir`;

  const open = options.filter((o) => o.path && !o.targetCaptured);
  const best = open[0]?.path;
  if (!best) {
    const text =
      options.length === 0
        ? `${name} não evolui.`
        : options.some((o) => o.targetCaptured)
          ? `Você já tem as evoluções de ${name} capturadas.`
          : `${name} ${entry.gender === 'male' ? 'macho' : 'fêmea'} não evolui.`;
    return <p className={styles.text}>{text}</p>;
  }

  const target = label(best.evolution.to);
  const others = open.length - 1;

  return (
    <div className={styles.evolution}>
      <p className={styles.evolutionTitle}>
        {best.ready ? (
          <>
            Pronto para evoluir em <strong>{target}</strong>.
          </>
        ) : (
          <>
            Próxima evolução: <strong>{target}</strong>
          </>
        )}
      </p>
      <BondMeter path={best} bondDays={ctx.bondDays} />
      <RequirementTags path={best} label={label} />
      {best.ready && (
        <ButtonLink to={evolveLink} className={styles.choose}>
          <Icon name="sparkles" size={16} />
          Evoluir
        </ButtonLink>
      )}
      {others > 0 && (
        <p className={styles.meta}>
          <Link to={evolveLink} className={styles.link}>
            {others === 1
              ? 'Há mais 1 caminho de evolução.'
              : `Há mais ${others} caminhos de evolução.`}
          </Link>
        </p>
      )}
    </div>
  );
}
