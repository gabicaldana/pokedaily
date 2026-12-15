import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import { speciesName } from '@/domain/speciesIndex';
import { itemSprite, useItemName } from '@/features/companion/items';
import { useTerms } from '@/features/pokemon/queries';
import { PurchaseConflict } from '@/services/storage/storage';
import { BuyConfirm } from './BuyConfirm';
import { useBuyItem, useCoins, useShop, type ShopRow } from './queries';
import { ShopError } from './shopService';
import { useShopStyles } from './useShopStyles';
import { Wallet } from './Wallet';

const buyErrorMessage = (error: unknown) =>
  error instanceof PurchaseConflict || error instanceof ShopError
    ? error.message
    : 'Não deu para concluir a compra. Tente de novo.';

/** Shop: evolution items for coins, stones first, with who could use each one. */
export function ShopScreen() {
  const styles = useShopStyles();
  const { rows, isError } = useShop();
  const { balance } = useCoins();
  const terms = useTerms().data;
  const buy = useBuyItem();
  const [chosen, setChosen] = useState<ShopRow | null>(null);
  const [bought, setBought] = useState<string | null>(null);

  // Stones keep their fixed order; the other items go by the name shown.
  const others = useMemo(() => {
    if (!rows) return undefined;
    const name = (item: string) => terms?.item(item).text ?? item;
    return rows
      .filter((r) => !r.stone)
      .sort((a, b) => name(a.item).localeCompare(name(b.item), 'pt-BR'));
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

  if (!rows || !others || balance === undefined) {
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

  return (
    <div className={styles.page}>
      <Wallet />
      <p className={styles.hint}>
        Cada Pokémon do dia revelado no próprio dia vale 1 moeda. O que você comprar vai direto para
        a <Link to="/mochila">Mochila</Link>.
      </p>
      {bought && <BoughtNotice item={bought} />}

      <ShelfSection
        title="Pedras"
        rows={rows.filter((r) => r.stone)}
        balance={balance}
        onBuy={open}
      />
      <ShelfSection title="Outros itens" rows={others} balance={balance} onBuy={open} />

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

function BoughtNotice({ item }: { item: string }) {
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
        <h3 className={styles.name} lang={name?.lang}>
          {name?.text}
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
