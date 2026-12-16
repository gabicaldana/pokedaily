import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { entryKey } from '@/domain/extraDraws';
import type { HistoryMonth } from '@/domain/history';
import { relativeDay, seenOnTime } from '@/domain/history';
import type { CollectionEntry, HistoryEntry } from '@/domain/models';
import { rarityTier, type RarityTier } from '@/domain/rarity';
import { getIndexEntry } from '@/domain/speciesIndex';
import { formatDexNumber, formatPokemonName } from '@/lib/format';
import { formatDateKey } from '@/lib/date';
import { RARITY_LABELS } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icon';
import { Button, ButtonLink } from '@/components/ui/primitives';
import { useRevealMissedDay } from '@/features/daily/useDailyPokemon';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { useSkin } from '@/theme/useSkin';
import { useHistoryStyles } from './useHistoryStyles';

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });

/** "1º de dezembro", "2 de dezembro" */
function dayAndMonth(dateKey: string): string {
  const text = formatDateKey(dateKey, { day: 'numeric', month: 'long' });
  return text.replace(/^1 /, '1º ');
}

/** Only the rarer finds get a label in the list, so they stand out. */
const NOTABLE: ReadonlySet<RarityTier> = new Set(['rare', 'very-rare', 'legendary', 'mythical']);

function DateBlock({ dateKey, todayKey }: { dateKey: string; todayKey: string }) {
  const styles = useHistoryStyles();
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  const label =
    relativeDay(dateKey, todayKey) ?? weekday.format(new Date(y, m - 1, d)).replace('.', '');
  return (
    <span className={styles.date}>
      <span className={styles.day}>{d}</span>
      <span className={styles.weekday}>{label}</span>
    </span>
  );
}

function HiddenItem({ entry, todayKey, onReveal }: ItemProps & { onReveal: () => void }) {
  const styles = useHistoryStyles();
  const reveal = useRevealMissedDay();
  const { skin } = useSkin();
  return (
    <li className={`${styles.item} ${styles.itemHidden}`}>
      <DateBlock dateKey={entry.dateKey} todayKey={todayKey} />
      <span className={styles.thumb} aria-hidden="true">
        <span className={styles.unknownMark}>?</span>
      </span>
      <span className={styles.info}>
        <span className={styles.name}>{skin === 'pixel' ? '???' : 'Não revelado'}</span>
        <span className={styles.meta}>Quem será que apareceu?</span>
      </span>
      <Button
        variant="soft"
        className={styles.revealButton}
        disabled={reveal.isPending}
        onClick={() => reveal.mutate(entry, { onSuccess: onReveal })}
      >
        Ver quem era
      </Button>
    </li>
  );
}

interface ItemProps {
  entry: HistoryEntry;
  todayKey: string;
}

function RevealedItem({
  entry,
  todayKey,
  collected,
  met,
  fresh,
  open,
  onToggle,
}: ItemProps & {
  collected: CollectionEntry | undefined;
  /** The species is in the Pokédex (met on this or another day). */
  met: boolean;
  /** Just revealed from this screen: pops in. */
  fresh: boolean;
  /** Missed days: whether the note under the row is showing. */
  open: boolean;
  onToggle: () => void;
}) {
  const styles = useHistoryStyles();
  const { skin } = useSkin();
  const species = getIndexEntry(entry.pokemonId);
  const name = species ? formatPokemonName(species.name) : `Pokémon ${entry.pokemonId}`;
  const tier = species ? rarityTier(species) : null;
  // Revealed only later, from the History: shows who it would have been.
  const missed = !seenOnTime(entry);
  const noteId = useId();

  const extra = entry.extra !== undefined;
  const content = (
    <>
      {extra ? (
        <span className={styles.extraMark}>
          <Icon name="extra" size={32} label={`Encontro extra ${entry.extra}`} />
        </span>
      ) : (
        <DateBlock dateKey={entry.dateKey} todayKey={todayKey} />
      )}
      <span className={styles.thumb}>
        <PokemonThumb id={entry.pokemonId} size={skin === 'pixel' ? 50 : 54} maxScale={2} />
      </span>
      <span className={styles.info}>
        <span className={styles.name}>{name}</span>
        <span className={styles.meta}>
          {formatDexNumber(entry.pokemonId)}
          {extra && <span className={styles.extraTag}>Extra</span>}
          {missed && !met && <span className={styles.escaped}>Escapou</span>}
          {tier && NOTABLE.has(tier) && (
            <span className={`${styles.rarity} ${styles[`rarity-${tier}`] ?? ''}`}>
              {RARITY_LABELS[tier]}
            </span>
          )}
        </span>
      </span>
      {(collected?.captured || collected?.favorite) && (
        <span className={styles.marks}>
          {collected.captured && <Icon name="ball" size={16} label="Capturado" />}
          {collected.favorite && <Icon name="heart" size={16} label="Favorito" />}
        </span>
      )}
    </>
  );

  return (
    <li
      className={
        [fresh && styles.fresh, extra && styles.extraRow].filter(Boolean).join(' ') || undefined
      }
    >
      {missed ? (
        // Missed days don't open the sheet straight away: the row shows/hides the note,
        // which explains the day and links to the sheet.
        <button
          type="button"
          className={`${styles.item} ${styles.itemMissed} ${styles.itemToggle}`}
          aria-expanded={open}
          aria-controls={open ? noteId : undefined}
          onClick={onToggle}
        >
          {content}
        </button>
      ) : (
        <Link to={`/pokemon/${entry.pokemonId}`} className={styles.item}>
          {content}
        </Link>
      )}
      {missed && open && (
        <div id={noteId} className={styles.missedNote} role={fresh ? 'status' : undefined}>
          <p>
            {met ? (
              <>
                Seu Pokémon de {dayAndMonth(entry.dateKey)} seria o <strong>{name}</strong>. Que bom
                que você já o encontrou em outro dia!
              </>
            ) : (
              <>
                Seu Pokémon de {dayAndMonth(entry.dateKey)} seria o <strong>{name}</strong>! Mas não
                se preocupe: ele ainda pode aparecer de novo para você capturar.
              </>
            )}
          </p>
          <ButtonLink
            to={`/pokemon/${entry.pokemonId}`}
            variant="soft"
            className={styles.noteAction}
          >
            Ver ficha
          </ButtonLink>
        </div>
      )}
    </li>
  );
}

export function HistoryList({
  months,
  todayKey,
  collection,
  metIds,
}: {
  months: HistoryMonth[];
  todayKey: string;
  collection: Readonly<Record<number, CollectionEntry>>;
  /** Species in the Pokédex. */
  metIds: ReadonlySet<number>;
}) {
  const styles = useHistoryStyles();
  // Days revealed from this screen get a small "pop" when they turn into a Pokémon.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  // Missed days whose note is open (by entryKey). A day revealed here opens with its note.
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <>
      {months.map((month) => (
        <section key={month.key} className={styles.month} aria-labelledby={`mes-${month.key}`}>
          <h2 id={`mes-${month.key}`} className={styles.monthTitle}>
            {month.label}
            <span className={styles.monthCount}>
              {month.days === 1 ? '1 dia' : `${month.days} dias`}
            </span>
          </h2>
          <ol className={styles.list}>
            {month.entries.map((entry) =>
              entry.revealedAt ? (
                <RevealedItem
                  key={entryKey(entry)}
                  entry={entry}
                  todayKey={todayKey}
                  collected={collection[entry.pokemonId]}
                  met={metIds.has(entry.pokemonId)}
                  fresh={fresh.has(entryKey(entry))}
                  open={open.has(entryKey(entry))}
                  onToggle={() => toggle(entryKey(entry))}
                />
              ) : (
                <HiddenItem
                  key={entryKey(entry)}
                  entry={entry}
                  todayKey={todayKey}
                  onReveal={() => {
                    setFresh((s) => new Set(s).add(entryKey(entry)));
                    setOpen((s) => new Set(s).add(entryKey(entry)));
                  }}
                />
              ),
            )}
          </ol>
        </section>
      ))}
    </>
  );
}
