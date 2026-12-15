import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import { ITEM_CATEGORIES, ITEM_CATEGORY_LABELS, type ItemCategory } from '@/domain/itemCatalog';
import { speciesName } from '@/domain/speciesIndex';
import { itemSprite, useItemName } from '@/features/companion/items';
import { itemPath } from '@/features/items/itemPath';
import { useTerms } from '@/features/pokemon/queries';
import { BuyConfirm } from './BuyConfirm';
import { buyErrorMessage } from './buyErrorMessage';
import { useBuyItem, useCoins, useShop, type ShopRow } from './queries';
import { useShopStyles } from './useShopStyles';
import { Wallet } from './Wallet';

/** Shop filters, kept in the address (?filtro=) so coming back from an item keeps it. */
const FILTERS = [
  { key: 'todos', label: 'Todos' },
  { key: 'uteis', label: 'Úteis para você' },
  { key: 'pedras', label: ITEM_CATEGORY_LABELS.stone, category: 'stone' },
  { key: 'segurar', label: ITEM_CATEGORY_LABELS.held, category: 'held' },
  { key: 'doces', label: ITEM_CATEGORY_LABELS.sweet, category: 'sweet' },
  { key: 'reliquias', label: ITEM_CATEGORY_LABELS.relic, category: 'relic' },
] as const satisfies readonly { key: string; label: string; category?: ItemCategory }[];

type FilterKey = (typeof FILTERS)[number]['key'];

const toFilter = (value: string | null): FilterKey =>
  FILTERS.find((f) => f.key === value)?.key ?? 'todos';

/** Shop: evolution items for coins, filtered by kind, each linking to its page. */
export function ShopScreen() {
  const styles = useShopStyles();
  const { rows, isError } = useShop();
  const { balance } = useCoins();
  const terms = useTerms().data;
  const buy = useBuyItem();
  const [params, setParams] = useSearchParams();
  const filter = toFilter(params.get('filtro'));
  const [chosen, setChosen] = useState<ShopRow | null>(null);
  const [bought, setBought] = useState<string | null>(null);

  // Stones keep their fixed order; the other items go by the name shown.
  const sorted = useMemo(() => {
    if (!rows) return undefined;
    const name = (item: string) => terms?.item(item).text ?? item;
    return [...rows].sort(
      (a, b) =>
        Number(b.category === 'stone') - Number(a.category === 'stone') ||
        (a.category === 'stone' ? 0 : name(a.item).localeCompare(name(b.item), 'pt-BR')),
    );
  }, [rows, terms]);

  if (isError) {
    return (
      <EmptyState icon="cloud" title="Não deu para abrir a loja">
        <p>Os dados salvos neste aparelho não puderam ser lidos. Tente recarregar o app.</p>
        <Button variant="soft" className={styles.action} onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </EmptyState>
    );
  }

  if (!sorted || balance === undefined) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height={56} />
        <Skeleton height={120} />
        <Skeleton height={120} />
      </div>
    );
  }

  const open = (row: ShopRow) => {
    buy.reset();
    setBought(null);
    setChosen(row);
  };

  const confirm = () => {
    if (!chosen) return;
    buy.mutate(chosen.item, {
      onSuccess: (purchase) => {
        setChosen(null);
        setBought(purchase.item);
      },
    });
  };

  const choose = (key: FilterKey) => {
    setBought(null);
    setParams(key === 'todos' ? {} : { filtro: key }, { replace: true });
  };

  const current = FILTERS.find((f) => f.key === filter)!;
  const sections: { title: string; rows: ShopRow[] }[] =
    filter === 'todos'
      ? ITEM_CATEGORIES.map((c) => ({
          title: ITEM_CATEGORY_LABELS[c],
          rows: sorted.filter((r) => r.category === c),
        })).filter((s) => s.rows.length > 0)
      : [
          {
            title: current.label,
            rows: sorted.filter((r) =>
              'category' in current ? r.category === current.category : r.users.length > 0,
            ),
          },
        ];

  return (
    <div className={styles.page}>
      <Wallet />
      <p className={styles.hint}>
        Cada Pokémon do dia revelado no próprio dia vale 1 moeda. O que você comprar vai direto para
        a <Link to="/mochila">Mochila</Link>.
      </p>

      <div className={styles.filters} role="group" aria-label="Filtrar itens">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={f.key === filter ? styles.filterOn : styles.filter}
            aria-pressed={f.key === filter}
            onClick={() => choose(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {bought && <BoughtNotice item={bought} />}

      {sections[0]?.rows.length === 0 ? (
        <p className={styles.emptyFilter}>
          Nenhum dos seus Pokémon capturados usa itens da Loja agora. Capture mais Pokémon do dia
          para ver o que eles podem usar.
        </p>
      ) : (
        sections.map((s) => (
          <ShelfSection
            key={s.title}
            title={s.title}
            rows={s.rows}
            balance={balance}
            onBuy={open}
          />
        ))
      )}

      {chosen && (
        <BuyConfirm
          item={chosen.item}
          price={chosen.price}
          balance={balance}
          busy={buy.isPending}
          error={buy.isError ? buyErrorMessage(buy.error) : null}
          onConfirm={confirm}
          onCancel={() => setChosen(null)}
        />
      )}
    </div>
  );
}

export function BoughtNotice({ item }: { item: string }) {
  const styles = useShopStyles();
  const name = useItemName(item);
  return (
    <p className={styles.bought} role="status">
      <Icon name="bag" size={32} />
      <span>
        <span lang={name?.lang}>{name?.text}</span> foi para a Mochila.
      </span>
    </p>
  );
}

function ShelfSection(props: {
  title: string;
  rows: ShopRow[];
  balance: number;
  onBuy: (row: ShopRow) => void;
}) {
  const styles = useShopStyles();
  const id = `shelf-${props.title}`;
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 className={styles.sectionTitle} id={id}>
        {props.title}
      </h2>
      <ul className={styles.shelf}>
        {props.rows.map((row) => (
          <ShelfItem key={row.item} row={row} balance={props.balance} onBuy={props.onBuy} />
        ))}
      </ul>
    </section>
  );
}

function ShelfItem({
  row,
  balance,
  onBuy,
}: {
  row: ShopRow;
  balance: number;
  onBuy: (row: ShopRow) => void;
}) {
  const styles = useShopStyles();
  const name = useItemName(row.item);
  const sprite = itemSprite(row.item);
  const short = balance < row.price;
  // The same Pokémon can use one item for two evolutions (e.g. by time of day).
  const users = [...new Set(row.users.map((u) => u.pokemonId))].map(speciesName);

  return (
    <li className={styles.item}>
      <span className={styles.spriteBox}>
        {sprite && <img className={styles.sprite} src={sprite} alt="" width={48} height={48} />}
      </span>
      <div className={styles.info}>
        <h3 className={styles.name}>
          <Link to={itemPath(row.item)} className={styles.nameLink} lang={name?.lang}>
            {name?.text}
          </Link>
        </h3>
        {users.length > 0 && <p className={styles.users}>Útil para: {users.join(', ')}</p>}
        {row.held > 0 && <p className={styles.held}>Na mochila: {row.held}</p>}
      </div>
      <div className={styles.buy}>
        <span className={styles.price}>
          <Icon name="coin" size={16} pastelSize={16} />
          {row.price}
        </span>
        <Button
          variant={short ? 'soft' : 'primary'}
          className={styles.buyButton}
          disabled={short}
          onClick={() => onBuy(row)}
          aria-label={`Comprar ${name?.text ?? row.item} por ${row.price} moedas`}
        >
          Comprar
        </Button>
        {short && <span className={styles.missing}>Faltam {row.price - balance}</span>}
      </div>
    </li>
  );
}
