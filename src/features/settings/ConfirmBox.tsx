import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/primitives';
import { useSettingsStyles } from './useSettingsStyles';

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Inline confirmation for destructive actions. Focus lands on "Cancelar" so a stray
 * Enter can't confirm; Escape cancels.
 */
export function ConfirmBox({ title, children, confirmLabel, busy, onConfirm, onCancel }: Props) {
  const styles = useSettingsStyles();
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => cancelRef.current?.focus(), []);

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className={styles.confirm}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) onCancel();
      }}
    >
      <p id={titleId} className={styles.confirmTitle}>
        {title}
      </p>
      <div className={styles.confirmText}>{children}</div>
      <div className={styles.actions}>
        <Button variant="soft" ref={cancelRef} onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
