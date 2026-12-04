import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { HistoryMonth } from '@/domain/history';
import { relativeDay, seenOnTime } from '@/domain/history';
import type { CollectionEntry, HistoryEntry } from '@/domain/models';
import { rarityTier, type RarityTier } from '@/domain/rarity';
import { getIndexEntry } from '@/domain/speciesIndex';
import { formatDexNumber, formatPokemonName } from '@/lib/format';
import { formatDateKey } from '@/lib/date';
import { RARITY_LABELS } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icon';
import { Button } from '@/components/ui/primitives';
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
}: ItemProps & {
  collected: CollectionEntry | undefined;
  /** The species is in the Pokédex (met on this or another day). */
  met: boolean;
  fresh: boolean;
}) {
  const styles = useHistoryStyles();
  const { skin } = useSkin();
  const species = getIndexEntry(entry.pokemonId);
  const name = species ? formatPokemonName(species.name) : `Pokémon ${entry.pokemonId}`;
  const tier = species ? rarityTier(species) : null;
  // Revealed only later, from the History: shows who it would have been.
  const missed = !seenOnTime(entry);

  return (
    <li className={fresh ? styles.fresh : undefined}>
      <Link
        to={`/pokemon/${entry.pokemonId}`}
        className={`${styles.item} ${missed ? styles.itemMissed : ''}`}
      >
        <DateBlock dateKey={entry.dateKey} todayKey={todayKey} />
        <span className={styles.thumb}>
          <PokemonThumb id={entry.pokemonId} size={skin === 'pixel' ? 50 : 54} maxScale={2} />
        </span>
        <span className={styles.info}>
          <span className={styles.name}>{name}</span>
          <span className={styles.meta}>
            {formatDexNumber(entry.pokemonId)}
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
      </Link>
      {missed && fresh && (
        <p className={styles.missedNote} role="status">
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

  return (
    <>
      {months.map((month) => (
        <section key={month.key} className={styles.month} aria-labelledby={`mes-${month.key}`}>
          <h2 id={`mes-${month.key}`} className={styles.monthTitle}>
            {month.label}
            <span className={styles.monthCount}>
              {month.entries.length === 1 ? '1 dia' : `${month.entries.length} dias`}
            </span>
          </h2>
          <ol className={styles.list}>
            {month.entries.map((entry) =>
              entry.revealedAt ? (
                <RevealedItem
                  key={entry.dateKey}
                  entry={entry}
                  todayKey={todayKey}
                  collected={collection[entry.pokemonId]}
                  met={metIds.has(entry.pokemonId)}
                  fresh={fresh.has(entry.dateKey)}
                />
              ) : (
                <HiddenItem
                  key={entry.dateKey}
                  entry={entry}
                  todayKey={todayKey}
                  onReveal={() => setFresh((s) => new Set(s).add(entry.dateKey))}
                />
              ),
            )}
          </ol>
        </section>
      ))}
    </>
  );
}
