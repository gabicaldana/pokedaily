import { Icon } from '@/components/ui/Icon';
import { ButtonLink } from '@/components/ui/primitives';
import { useCoins } from './queries';
import { useShopStyles } from './useShopStyles';

/** The coin balance, with a way into the shop when `toShop` is set (on the Bag screen). */
export function Wallet({ toShop = false }: { toShop?: boolean }) {
  const styles = useShopStyles();
  const { balance } = useCoins();
  return (
    <div className={styles.wallet}>
      <p className={styles.balance} aria-live="polite">
        <Icon name="coin" size={32} />
        {balance === undefined ? (
          <span className={styles.balanceText}>…</span>
        ) : (
          <span className={styles.balanceText}>
            <strong className={styles.balanceNumber}>{balance}</strong>{' '}
            {balance === 1 ? 'moeda' : 'moedas'}
          </span>
        )}
      </p>
      {toShop && (
        <ButtonLink to="/mochila/loja" variant="soft" className={styles.shopLink}>
          Loja
          <Icon name="arrow-right" size={32} />
        </ButtonLink>
      )}
    </div>
  );
}
