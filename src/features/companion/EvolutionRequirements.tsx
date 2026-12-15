import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { EvolutionPath } from '@/domain/companion';
import type { CheckKind, Requirement } from '@/domain/evolutionRules';
import { formatDexNumber } from '@/lib/format';
import { GENDER_LABELS, TIME_OF_DAY_LABELS, TYPE_LABELS } from '@/lib/i18n';
import { itemSprite, useItemName } from './items';
import { itemPath } from '@/features/items/itemPath';
import { useCompanionStyles } from './useCompanionStyles';

/** Bond days of one way of evolving, as an HP-style bar ("3 de 6 dias · faltam 3"). */
export function BondMeter({ path, bondDays }: { path: EvolutionPath; bondDays: number }) {
  const styles = useCompanionStyles();
  const { days } = path.requirement;
  if (days <= 0) return null;
  const have = Math.min(bondDays, days);
  const left = path.daysLeft;
  return (
    <>
      <div
        className={styles.track}
        role="progressbar"
        aria-label="Dias de convivência"
        aria-valuemin={0}
        aria-valuemax={days}
        aria-valuenow={have}
      >
        <span
          className={styles.fill}
          style={{ '--pct': `${(have / days) * 100}%` } as CSSProperties}
        />
      </div>
      <p className={styles.meta}>
        {have} de {days} dias
        {left > 0 && ` · ${left === 1 ? 'falta 1' : `faltam ${left}`}`}
      </p>
    </>
  );
}

interface TagsProps {
  path: EvolutionPath;
  /** Name of a species, or "???" while it is undiscovered. */
  label: (id: number) => string;
}

/** Every condition of a way besides days, as a tag: solid when met, dashed when not. */
export function RequirementTags({ path, label }: TagsProps) {
  const styles = useCompanionStyles();
  const tags = path.checks.filter((c) => c.kind !== 'days');
  if (tags.length === 0) return null;
  return (
    <ul className={styles.tags} aria-label="Outras condições">
      {tags.map((c) => (
        <li key={c.kind} className={c.ok ? styles.tagOk : styles.tag}>
          <Condition kind={c.kind} req={path.requirement} label={label} />
          <span className="sr-only">{c.ok ? ' (cumprida)' : ' (falta)'}</span>
        </li>
      ))}
    </ul>
  );
}

interface ConditionProps {
  kind: CheckKind;
  req: Requirement;
  label: (id: number) => string;
}

function Condition({ kind, req, label }: ConditionProps) {
  const styles = useCompanionStyles();
  const item = useItemName(req.item);
  switch (kind) {
    case 'item': {
      const sprite = itemSprite(req.item!);
      return (
        <>
          {sprite && (
            <img className={styles.tagSprite} src={sprite} alt="" width={24} height={24} />
          )}
          <Link className={styles.tagLink} to={itemPath(req.item!)} lang={item?.lang}>
            {item?.text}
          </Link>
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
