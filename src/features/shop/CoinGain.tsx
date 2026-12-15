import { Icon } from '@/components/ui/Icon';
import { COINS_PER_DAY } from '@/domain/coins';
import { seenOnTime } from '@/domain/history';
import type { HistoryEntry } from '@/domain/models';
import { coinsLabel } from './coinsLabel';
import { useCoins } from './queries';
import { useShopStyles } from './useShopStyles';

/** The coin a reveal on its own day gave, shown on Today with the new balance. */
export function CoinGain({ entry }: { entry: HistoryEntry }) {
  const styles = useShopStyles();
  const { balance } = useCoins();
  if (!seenOnTime(entry)) return null;
  return (
    <p className={styles.gain}>
      <Icon name="coin" size={32} />
      <span className={styles.gainText}>+{coinsLabel(COINS_PER_DAY)}</span>
      {balance !== undefined && <span className={styles.gainBalance}>Saldo: {balance}</span>}
    </p>
  );
}
