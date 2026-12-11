import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { itemSprite, useItemName } from '@/features/companion/items';
import { useEvolveStyles } from './useEvolveStyles';

interface Props {
  name: string;
  /** New species' name, or "???" while undiscovered. */
  target: string;
  /** Item the evolution spends, if any. */
  item?: string;
  bondDays: number;
  isCompanion: boolean;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal check before evolving: what is spent and what happens to the previous form.
 * Focus lands on "Cancelar", so a stray Enter can't confirm; Esc cancels.
 */
export function EvolveConfirm(props: Props) {
  const { name, target, item, bondDays, isCompanion, busy, error, onConfirm, onCancel } = props;
  const styles = useEvolveStyles();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const itemName = useItemName(item);
  const sprite = item ? itemSprite(item) : null;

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
          <Icon name="sparkles" size={32} />
          {target === '???' ? `Evoluir ${name}?` : `Evoluir ${name} em ${target}?`}
        </h2>
        <ul className={styles.confirmList}>
          {itemName && (
            <li>
              <span className={styles.confirmItem}>
                Usa 1
                {sprite && (
                  <img className={styles.itemSprite} src={sprite} alt="" width={24} height={24} />
                )}
                <strong lang={itemName.lang}>{itemName.text}</strong>
              </span>{' '}
              da mochila.
            </li>
          )}
          <li>
            {name} volta ao sorteio. Para capturar outro, ele precisa aparecer de novo como seu
            Pokémon do dia.
          </li>
          {bondDays > 0 && (
            <li>Os dias de convivência não passam para a evolução: ela começa do zero.</li>
          )}
          {isCompanion && <li>A evolução continua sendo seu companheiro.</li>}
        </ul>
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
            Evoluir
          </Button>
        </div>
      </div>
    </dialog>
  );
}
