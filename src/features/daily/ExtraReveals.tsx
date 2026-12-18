import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { entryKey, extraBlock, extrasOn, nextExtra } from '@/domain/extraDraws';
import { unusedExtraGifts } from '@/domain/gifts';
import type { HistoryEntry } from '@/domain/models';
import { getIndexEntry } from '@/domain/speciesIndex';
import { formatDexNumber, formatPokemonName } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import { Button, Card, Skeleton } from '@/components/ui/primitives';
import { SparkleBurst, type SparklePoints } from '@/components/ui/SparkleBurst';
import { CollectionActions } from '@/features/collection/CollectionActions';
import { useGifts, useHistory } from '@/features/collection/queries';
import { usePokemon } from '@/features/pokemon/queries';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { coinsLabel } from '@/features/shop/coinsLabel';
import { useCoins } from '@/features/shop/queries';
import { ExtraRevealConflict } from '@/services/storage/storage';
import { useSkin, useSkinStyles } from '@/theme/useSkin';
import { ExtraConfirm } from './ExtraConfirm';
import { ExtraRevealError } from './dailyService';
import { useBuyExtraReveal } from './useDailyPokemon';
import pastelStyles from './extra.pastel.module.css';
import pixelStyles from './extra.pixel.module.css';

const useExtraStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });

/** A small burst around the portrait of a Pokémon just met. */
const PORTRAIT_SPARKLES: SparklePoints = [
  [-52, -40],
  [0, -60],
  [52, -40],
  [-60, 16],
  [60, 16],
];

const errorMessage = (error: unknown) =>
  error instanceof ExtraRevealError || error instanceof ExtraRevealConflict
    ? error.message
    : 'Não deu para revelar o encontro extra. Tente de novo.';

/**
 * Extra reveals on Today (Stage 11.3), shown once the day's Pokémon is revealed: the
 * offer with the next price, and the Pokémon met in extras today, newest first.
 */
export function ExtraReveals({ todayKey }: { todayKey: string }) {
  const styles = useExtraStyles();
  const history = useHistory().data;
  const gifts = useGifts().data;
  const { balance } = useCoins();
  const buy = useBuyExtraReveal();
  // 'coins' or 'gift': how the extra being confirmed is paid.
  const [confirming, setConfirming] = useState<'coins' | 'gift' | null>(null);
  // The extra bought from this screen: it sparkles and takes the focus.
  const [fresh, setFresh] = useState<string | null>(null);
  const titleId = useId();
  const listTitleId = useId();

  if (!history || !gifts || balance === undefined) return null;
  const block = extraBlock(history, todayKey, balance);
  if (block === 'not-revealed') return null;

  const extras = extrasOn(history, todayKey).reverse();
  const { price } = nextExtra(history, todayKey);
  const giftExtras = unusedExtraGifts(gifts, history).length;

  return (
    <>
      <Card className={styles.offer} aria-labelledby={titleId}>
        <h2 id={titleId} className={styles.title}>
          <Icon name="extra" size={32} />
          Encontro extra
        </h2>
        <p className={styles.text}>
          {extras.length === 0
            ? 'Quer conhecer mais um Pokémon hoje?'
            : 'Quer conhecer mais um Pokémon?'}{' '}
          Cada encontro extra no mesmo dia custa 10 moedas a mais que o anterior.
        </p>
        <p className={styles.balance}>
          <Icon name="coin" size={32} />
          Saldo: {coinsLabel(balance)}
        </p>
        <Button
          className={styles.buy}
          disabled={block === 'coins' || buy.isPending}
          onClick={() => {
            buy.reset();
            setConfirming('coins');
          }}
        >
          <span aria-hidden="true">Revelar mais um</span>
          <span className={styles.price} aria-hidden="true">
            <Icon name="coin" size={16} pastelSize={18} />
            {price}
          </span>
          <span className="visually-hidden">Revelar mais um por {coinsLabel(price)}</span>
        </Button>
        {block === 'coins' && (
          <p className={styles.hint}>
            Faltam {coinsLabel(price - balance)}. Cada dia revelado no prazo rende 1 moeda.
          </p>
        )}
        {giftExtras > 0 && (
          <Button
            variant="soft"
            className={styles.buy}
            disabled={buy.isPending}
            onClick={() => {
              buy.reset();
              setConfirming('gift');
            }}
          >
            <Icon name="sparkles" size={16} pastelSize={18} />
            Usar revelação de presente ({giftExtras})
          </Button>
        )}
      </Card>

      {extras.length > 0 && (
        <section className={styles.section} aria-labelledby={listTitleId}>
          <h2 id={listTitleId} className={styles.sectionTitle}>
            Encontros extras de hoje
          </h2>
          <ol className={styles.list}>
            {extras.map((entry) => (
              <ExtraCard key={entryKey(entry)} entry={entry} fresh={entryKey(entry) === fresh} />
            ))}
          </ol>
        </section>
      )}

      {confirming && (
        <ExtraConfirm
          price={price}
          balance={balance}
          giftsLeft={confirming === 'gift' ? giftExtras : undefined}
          busy={buy.isPending}
          error={buy.error ? errorMessage(buy.error) : null}
          onCancel={() => setConfirming(null)}
          onConfirm={() =>
            buy.mutate(
              { dateKey: todayKey, gift: confirming === 'gift' },
              {
                onSuccess: (entry) => {
                  setConfirming(null);
                  setFresh(entryKey(entry));
                },
              },
            )
          }
        />
      )}
    </>
  );
}

function ExtraCard({ entry, fresh }: { entry: HistoryEntry; fresh: boolean }) {
  const styles = useExtraStyles();
  const { skin } = useSkin();
  const pokemon = usePokemon(entry.pokemonId);
  const heading = useRef<HTMLHeadingElement>(null);
  const species = getIndexEntry(entry.pokemonId);
  const name = species ? formatPokemonName(species.name) : `Pokémon ${entry.pokemonId}`;

  useEffect(() => {
    if (!fresh) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [fresh]);

  return (
    <Card as="li" className={`${styles.card} ${fresh ? styles.fresh : ''}`}>
      <div className={styles.head}>
        <span className={styles.portrait}>
          <PokemonThumb id={entry.pokemonId} size={skin === 'pixel' ? 72 : 76} maxScale={3} />
          {fresh && (
            <SparkleBurst
              pixel={skin === 'pixel'}
              points={PORTRAIT_SPARKLES}
              delay={150}
              className={styles.burst}
            />
          )}
        </span>
        <div className={styles.who}>
          <span className={styles.tag}>
            <Icon name="extra" size={16} pastelSize={14} />
            Extra {entry.extra}
          </span>
          <h3 ref={heading} tabIndex={-1} className={styles.name}>
            <Link to={`/pokemon/${entry.pokemonId}`}>{name}</Link>
          </h3>
          <span className={styles.meta}>{formatDexNumber(entry.pokemonId)}</span>
        </div>
      </div>
      {fresh && (
        <p className="visually-hidden" role="status">
          Você encontrou {name}!
        </p>
      )}
      {pokemon.data ? <CollectionActions pokemon={pokemon.data} /> : <Skeleton height={48} />}
    </Card>
  );
}
