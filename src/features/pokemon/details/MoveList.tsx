import { useId, useMemo, useState } from 'react';
import {
  defaultGame,
  gamesWithMoves,
  MOVE_METHODS,
  movesForGame,
  type MoveMethod,
} from '@/domain/learnset';
import type { LearnsetEntry } from '@/domain/models';
import type { DamageClass } from '@/services/i18n/terms';
import { Button, Card, Skeleton } from '@/components/ui/primitives';
import { TypeBadge } from '../badges';
import { useTerms } from '../queries';
import { useDetailStyles } from './useDetailStyles';

const METHOD_LABELS: Record<MoveMethod, string> = {
  'level-up': 'Por nível',
  machine: 'Máquinas',
  egg: 'Ovo',
  tutor: 'Tutor',
  other: 'Outros',
};

const CLASS_LABELS: Record<DamageClass, string> = {
  physical: 'Físico',
  special: 'Especial',
  status: 'Status',
};

/** Rows shown before "show all": keeps the page short on phones. */
const PREVIEW = 12;
/** Don't hide just a handful of rows behind a button. */
const SLACK = 4;

const collator = new Intl.Collator('pt-BR');

export function MoveList({ learnset }: { learnset: LearnsetEntry[] }) {
  const styles = useDetailStyles();
  const terms = useTerms().data;
  const selectId = useId();
  const games = useMemo(() => gamesWithMoves(learnset), [learnset]);
  const [gameId, setGameId] = useState(() => defaultGame(learnset)?.id);
  const [method, setMethod] = useState<MoveMethod | null>(null);
  const [expanded, setExpanded] = useState(false);

  const game = games.find((g) => g.id === gameId) ?? games[0];
  const moves = useMemo(() => (game ? movesForGame(learnset, game) : []), [learnset, game]);
  const counts = new Map<MoveMethod, number>();
  for (const m of moves) counts.set(m.method, (counts.get(m.method) ?? 0) + 1);
  const methods = MOVE_METHODS.filter((m) => counts.has(m));
  const active = method && counts.has(method) ? method : methods[0];

  if (!game) return null;

  const rows =
    terms && active
      ? moves
          .filter((m) => m.method === active)
          .map((m) => ({ ...m, info: terms.move(m.move) }))
          .sort((a, b) =>
            active === 'level-up' ? 0 : collator.compare(a.info.label.text, b.info.label.text),
          )
      : [];
  const collapsible = rows.length > PREVIEW + SLACK;
  const visible = expanded || !collapsible ? rows : rows.slice(0, PREVIEW);
  const someEnglish = rows.some((r) => r.info.label.lang === 'en');

  return (
    <Card>
      <h3 className={styles.heading}>Golpes</h3>

      <div className={styles.gameField}>
        <label htmlFor={selectId} className={styles.fieldLabel}>
          Jogo
        </label>
        <select
          id={selectId}
          className={styles.select}
          value={game.id}
          onChange={(e) => {
            setGameId(e.target.value);
            setExpanded(false);
          }}
        >
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Forma de aprender">
        {methods.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={m === active}
            className={styles.tab}
            onClick={() => {
              setMethod(m);
              setExpanded(false);
            }}
          >
            {methods.length === 1 && m === 'other' ? 'Todos' : METHOD_LABELS[m]}
            <span className={styles.tabCount}>{counts.get(m)}</span>
          </button>
        ))}
      </div>

      {!terms ? (
        <Skeleton height={240} />
      ) : (
        <ul className={styles.moves} role="tabpanel">
          {visible.map((r) => (
            <li key={`${r.method}:${r.move}`} className={styles.move}>
              {active === 'level-up' && (
                <span className={styles.moveLevel}>
                  {r.level === 0 ? (
                    <abbr title="Aprende ao evoluir">Evo.</abbr>
                  ) : (
                    <>
                      <span className={styles.moveLevelLabel}>Nv.</span> {r.level}
                    </>
                  )}
                </span>
              )}
              <span className={styles.moveMain}>
                <span className={styles.moveName} lang={r.info.label.lang}>
                  {r.info.label.text}
                </span>
                <span className={styles.moveMeta}>
                  {[
                    CLASS_LABELS[r.info.damageClass],
                    r.info.power != null && `Poder ${r.info.power}`,
                    r.info.accuracy != null && `Precisão ${r.info.accuracy}%`,
                    r.info.pp != null && `PP ${r.info.pp}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              {r.info.type && <TypeBadge type={r.info.type} size="sm" />}
            </li>
          ))}
        </ul>
      )}

      {collapsible && (
        <Button variant="soft" className={styles.more} onClick={() => setExpanded((e) => !e)}>
          {expanded ? 'Mostrar menos' : `Mostrar todos (${rows.length})`}
        </Button>
      )}

      {someEnglish && (
        <p className={styles.note}>
          Golpes sem nome oficial em português aparecem com o nome original em inglês.
        </p>
      )}
    </Card>
  );
}
