import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { coinsLabel } from '@/features/shop/coinsLabel';
import { useShopStyles } from '@/features/shop/useShopStyles';

interface Props {
  price: number;
  balance: number;
  /** Gift reveals left before this one (Stage 11.7): when set, no coins are spent. */
  giftsLeft?: number;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal check before an extra reveal, like the shop's BuyConfirm: focus lands on
 * "Cancelar", so a stray Enter can't spend coins; Esc and a tap outside cancel.
 */
export function ExtraConfirm({
  price,
  balance,
  giftsLeft,
  busy,
  error,
  onConfirm,
  onCancel,
}: Props) {
  const gift = giftsLeft !== undefined;
  const styles = useShopStyles();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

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
          <Icon name="extra" size={48} />
          <span>
            {gift
              ? 'Usar uma revelação de presente?'
              : `Gastar ${coinsLabel(price)} em um encontro extra?`}
          </span>
        </h2>
        <p className={styles.confirmNote}>
          Ele entra na sua Pokédex e pode ser capturado, e a captura pode trazer um item. Encontros
          extras não rendem moeda nem dia de convivência.
        </p>
        {gift ? (
          <p className={styles.confirmText}>
            <Icon name="sparkles" size={32} />
            {giftsLeft - 1 === 0
              ? 'Depois, não sobra revelação de presente.'
              : giftsLeft - 1 === 1
                ? 'Depois, sobra 1 revelação de presente.'
                : `Depois, sobram ${giftsLeft - 1} revelações de presente.`}
          </p>
        ) : (
          <p className={styles.confirmText}>
            <Icon name="coin" size={32} />
            Depois, sobram {coinsLabel(balance - price)}.
          </p>
        )}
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
            Revelar
          </Button>
        </div>
      </div>
    </dialog>
  );
}
