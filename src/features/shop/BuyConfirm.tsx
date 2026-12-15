import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { itemSprite, useItemName } from '@/features/companion/items';
import { coinsLabel } from './coinsLabel';
import { useShopStyles } from './useShopStyles';

interface Props {
  item: string;
  price: number;
  balance: number;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal check before buying. Focus lands on "Cancelar", so a stray Enter can't spend
 * coins; Esc and a tap outside cancel.
 */
export function BuyConfirm({ item, price, balance, busy, error, onConfirm, onCancel }: Props) {
  const styles = useShopStyles();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const name = useItemName(item);
  const sprite = itemSprite(item);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    cancelRef.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.confirm}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => e.target === e.currentTarget && !busy && onCancel()}
    >
      <div className={styles.confirmBody}>
        <h2 id={titleId} className={styles.confirmTitle}>
          {sprite && <img className={styles.sprite} src={sprite} alt="" width={48} height={48} />}
          <span>
            Comprar <span lang={name?.lang}>{name?.text}</span> por {coinsLabel(price)}?
          </span>
        </h2>
        <p className={styles.confirmText}>
          <Icon name="coin" size={32} />
          Depois da compra, sobram {coinsLabel(balance - price)}.
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.confirmActions}>
          <Button variant="soft" ref={cancelRef} onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
          <Button onClick={onConfirm} disabled={busy}>
            Comprar
          </Button>
        </div>
      </div>
    </dialog>
  );
}
