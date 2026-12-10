import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import evolutionItems from '@/data/evolution-items.json';
import { Button, Card } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { evolutionContext, evolutionPaths } from '@/domain/companion';
import { evolutionsFrom, type CheckKind, type Requirement } from '@/domain/evolutionRules';
import type { CollectionEntry } from '@/domain/models';
import { getIndexEntry, speciesName } from '@/domain/speciesIndex';
import { formatDexNumber } from '@/lib/format';
import { bondDaysLabel, GENDER_LABELS, TIME_OF_DAY_LABELS, TYPE_LABELS } from '@/lib/i18n';
import { useSkin } from '@/theme/useSkin';
import { useCollection, useDiscovered, useHistory } from '@/features/collection/queries';
import { useTerms } from '@/features/pokemon/queries';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { CompanionPicker } from './CompanionPicker';
import { useCompanion } from './queries';
import { useCompanionStyles } from './useCompanionStyles';

const ITEM_SPRITES: Record<string, { sprite: string | null }> = evolutionItems;

/** Local hour, refreshed every minute (time-of-day evolutions follow the device clock). */
function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return hour;
}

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
      <Icon name="companion" size={16} />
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
              <Icon name={entry.gender} size={16} label={GENDER_LABELS[entry.gender]} />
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
  const discovered = useDiscovered().data;
  const hour = useHour();
  if (!history || !collection || !discovered) return null;

  const ctx = evolutionContext(entry, history, collection, getIndexEntry, hour);
  const paths = evolutionPaths(entry.pokemonId, ctx);
  const known = new Set(discovered.map((d) => d.pokemonId));
  // Species not discovered yet stay secret, as in the Pokédex.
  const label = (id: number) => (known.has(id) ? speciesName(id) : '???');

  const [best, ...others] = paths;
  if (!best) {
    const blocked = evolutionsFrom(entry.pokemonId).length > 0 && entry.gender;
    return (
      <p className={styles.text}>
        {blocked
          ? `${name} ${entry.gender === 'male' ? 'macho' : 'fêmea'} não evolui.`
          : `${name} não evolui.`}
      </p>
    );
  }

  const { requirement: req, daysLeft } = best;
  const target = label(best.evolution.to);
  const have = Math.min(ctx.bondDays, req.days);
  const tags = best.checks.filter((c) => c.kind !== 'days');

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
      {req.days > 0 && (
        <>
          <div
            className={styles.track}
            role="progressbar"
            aria-label="Dias de convivência"
            aria-valuemin={0}
            aria-valuemax={req.days}
            aria-valuenow={have}
          >
            <span
              className={styles.fill}
              style={{ '--pct': `${(have / req.days) * 100}%` } as CSSProperties}
            />
          </div>
          <p className={styles.meta}>
            {have} de {req.days} dias
            {daysLeft > 0 && ` · ${daysLeft === 1 ? 'falta 1' : `faltam ${daysLeft}`}`}
          </p>
        </>
      )}
      {tags.length > 0 && (
        <ul className={styles.tags} aria-label="Outras condições">
          {tags.map((c) => (
            <li key={c.kind} className={c.ok ? styles.tagOk : styles.tag}>
              <Condition kind={c.kind} req={req} label={label} />
              <span className="sr-only">{c.ok ? ' (cumprida)' : ' (falta)'}</span>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <p className={styles.meta}>
          {others.length === 1
            ? 'Há mais 1 caminho de evolução.'
            : `Há mais ${others.length} caminhos de evolução.`}
        </p>
      )}
    </div>
  );
}

interface ConditionProps {
  kind: CheckKind;
  req: Requirement;
  label: (id: number) => string;
}

function Condition({ kind, req, label }: ConditionProps) {
  const styles = useCompanionStyles();
  const terms = useTerms().data;
  switch (kind) {
    case 'item': {
      const item = req.item!;
      const text = terms?.item(item);
      const sprite = ITEM_SPRITES[item]?.sprite;
      return (
        <>
          {sprite && (
            <img className={styles.tagSprite} src={sprite} alt="" width={24} height={24} />
          )}
          <span lang={text?.lang === 'en' ? 'en' : undefined}>{text?.text ?? item}</span>
        </>
      );
    }
    case 'time':
      return <>{TIME_OF_DAY_LABELS[req.time!]}</>;
    case 'gender':
      return <>{GENDER_LABELS[req.gender!]}</>;
    case 'owns': {
      const id = req.owns!;
      const who = label(id);
      return <>Ter {who === '???' ? formatDexNumber(id) : who} capturado</>;
    }
    case 'ownsType':
      return <>Ter um Pokémon do tipo {TYPE_LABELS[req.ownsType!]} capturado</>;
    case 'days':
      return null;
  }
}
