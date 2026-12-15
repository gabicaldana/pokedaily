import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import {
  ITEM_CATEGORY_LABELS,
  itemCategory,
  waysWithItem,
  type ItemWay,
} from '@/domain/itemCatalog';
import { itemPrice } from '@/domain/shop';
import { speciesName } from '@/domain/speciesIndex';
import { useDiscovered } from '@/features/collection/queries';
import { itemSprite } from '@/features/companion/items';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { useTerms } from '@/features/pokemon/queries';
import { BuyConfirm } from '@/features/shop/BuyConfirm';
import { coinsLabel } from '@/features/shop/coinsLabel';
import { useBuyItem, useCoins, useItemDetail } from '@/features/shop/queries';
import { buyErrorMessage } from '@/features/shop/buyErrorMessage';
import { BoughtNotice } from '@/features/shop/ShopScreen';
import { useSkin, useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './item.pastel.module.css';
import pixelStyles from './item.pixel.module.css';
import { hiddenWaysLabel, wayConditions } from './wayConditions';

const useItemStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });

/** The item's page: what it is, what it is for, who evolves with it, and buying it. */
export function ItemScreen({ item }: { item: string }) {
  const styles = useItemStyles();
  const terms = useTerms().data;
  const { held, users, collection, isError } = useItemDetail(item);
  const discovered = useDiscovered().data;
  const { balance } = useCoins();
  const buy = useBuyItem();
  const [confirming, setConfirming] = useState(false);
  const [bought, setBought] = useState(false);

  if (isError) {
    return (
      <EmptyState icon="cloud" title="Não deu para abrir este item">
        <p>Os dados salvos neste aparelho não puderam ser lidos. Tente recarregar o app.</p>
      </EmptyState>
    );
  }
  if (!terms || held === undefined || !collection || !discovered || balance === undefined) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height={200} />
        <Skeleton height={100} />
      </div>
    );
  }

  const info = terms.itemInfo(item);
  const category = itemCategory(item);
  const price = itemPrice(item);
  const sprite = itemSprite(item);
  const ways = waysWithItem(item);
  const known = new Set(discovered.map((d) => d.pokemonId));
  // Ways where both species are still unknown fold into one line.
  const shown = ways.filter((w) => known.has(w.from) || known.has(w.to));
  const hidden = ways.length - shown.length;
  const ready = new Set(users.filter((u) => u.ready).map((u) => `${u.pokemonId}-${u.to}`));

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-label="Item">
        <span className={styles.spriteBox}>
          {sprite && <img className={styles.sprite} src={sprite} alt="" width={96} height={96} />}
        </span>
        <div className={styles.chips}>
          {category && <span className={styles.chip}>{ITEM_CATEGORY_LABELS[category]}</span>}
          {price !== null ? (
            <span className={styles.chip}>
              <Icon name="coin" size={16} pastelSize={16} />
              {coinsLabel(price)}
            </span>
          ) : (
            <span className={styles.chipMuted}>Não vendido na Loja</span>
          )}
          <span className={held > 0 ? styles.chip : styles.chipMuted}>Na mochila: {held}</span>
        </div>
      </section>

      {bought && <BoughtNotice item={item} />}

      {info.description && (
        <section className={styles.card} aria-labelledby="item-description">
          <h2 className={styles.cardTitle} id="item-description">
            Descrição
          </h2>
          <p className={styles.text}>{info.description.text}</p>
        </section>
      )}

      {ways.length > 0 && (
        <section className={styles.card} aria-labelledby="item-ways">
          <h2 className={styles.cardTitle} id="item-ways">
            Evoluções com este item
          </h2>
          {shown.length > 0 && (
            <ul className={styles.ways}>
              {shown.map((way) => (
                <WayRow
                  key={`${way.from}-${way.to}-${way.requirement.days}-${way.requirement.time ?? ''}`}
                  way={way}
                  known={known}
                  canEvolve={
                    collection[way.from]?.captured === true && collection[way.to]?.captured !== true
                  }
                  ready={held > 0 && ready.has(`${way.from}-${way.to}`)}
                />
              ))}
            </ul>
          )}
          {hidden > 0 && (
            <p className={styles.hiddenWays}>{hiddenWaysLabel(hidden, shown.length > 0)}</p>
          )}
        </section>
      )}

      {price !== null && (
        <section className={styles.buyBox} aria-label="Comprar">
          <p className={styles.buyText}>
            Você tem {coinsLabel(balance)}.
            {balance < price && ` Faltam ${price - balance} para comprar.`}
          </p>
          <Button
            disabled={balance < price}
            variant={balance < price ? 'soft' : 'primary'}
            onClick={() => {
              buy.reset();
              setBought(false);
              setConfirming(true);
            }}
          >
            Comprar por {coinsLabel(price)}
          </Button>
        </section>
      )}

      {info.label.translated && (
        <p className={styles.note}>
          Tradução PokéDaily · Nome em inglês: <span lang="en">{info.english}</span>
        </p>
      )}

      {confirming && price !== null && (
        <BuyConfirm
          item={item}
          price={price}
          balance={balance}
          busy={buy.isPending}
          error={buy.isError ? buyErrorMessage(buy.error) : null}
          onConfirm={() =>
            buy.mutate(item, {
              onSuccess: () => {
                setConfirming(false);
                setBought(true);
              },
            })
          }
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

function WayRow({
  way,
  known,
  canEvolve,
  ready,
}: {
  way: ItemWay;
  known: ReadonlySet<number>;
  canEvolve: boolean;
  ready: boolean;
}) {
  const styles = useItemStyles();
  const { skin } = useSkin();
  const conditions = wayConditions(way.requirement, known);
  return (
    <li className={styles.way}>
      <div className={styles.pair}>
        <Species id={way.from} known={known.has(way.from)} />
        <Icon name="arrow-right" size={32} className={styles.arrow} />
        <Species id={way.to} known={known.has(way.to)} />
      </div>
      <p className={styles.conditions}>{conditions.join(' · ')}</p>
      {canEvolve && (
        <Link to={`/pokemon/${way.from}/evoluir`} className={styles.evolve}>
          {ready ? 'Pronto para evoluir' : 'Ver como evoluir'}
          <Icon name="arrow-right" size={skin === 'pixel' ? 16 : 24} />
        </Link>
      )}
    </li>
  );
}

function Species({ id, known }: { id: number; known: boolean }) {
  const styles = useItemStyles();
  const { skin } = useSkin();
  return (
    <span className={styles.species}>
      <span className={styles.thumb}>
        {known ? (
          <PokemonThumb id={id} size={skin === 'pixel' ? 40 : 44} />
        ) : (
          <span className={styles.unknown} aria-hidden="true">
            ?
          </span>
        )}
      </span>
      <span className={styles.speciesName}>{known ? speciesName(id) : '???'}</span>
    </span>
  );
}
