import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import type { MissionPlace } from '@/domain/missions';
import { useMissionStyles } from './useMissionStyles';

interface Props {
  name: string;
  place: MissionPlace;
  /** It already went on a day mission today: it needs to rest. */
  tired: boolean;
  returnsAt: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal check before sending a mission, like the shop's: focus lands on "Cancelar", so a
 * stray Enter sends nobody; Esc and a tap outside cancel. On a second try with the same Pokémon in a day
 * it only says the Pokémon needs to rest (one day mission per Pokémon a day).
 */
export function SendConfirm({
  name,
  place,
  tired,
  returnsAt,
  busy,
  error,
  onConfirm,
  onCancel,
}: Props) {
  const styles = useMissionStyles();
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
          <Icon name="flag" size={48} />
          <span>{tired ? `${name} precisa descansar.` : `Enviar ${name} ${place.to}?`}</span>
        </h2>
        {tired ? (
          <p className={styles.confirmNote}>
            Amanhã vai estar melhor. Cada Pokémon vai em uma missão do dia por dia.
          </p>
        ) : (
          <>
            <p className={styles.confirmText}>
              <Icon name="clock" size={32} />
              Volta em {place.hours} horas, às {returnsAt}.
            </p>
            <p className={styles.confirmNote}>
              Enquanto estiver fora, não pode ser companheiro, evoluir nem ser solto.
            </p>
          </>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.confirmActions}>
          {tired ? (
            <Button ref={cancelRef} onClick={onCancel}>
              Tudo bem
            </Button>
          ) : (
            <>
              <Button variant="soft" ref={cancelRef} onClick={onCancel} disabled={busy}>
                Cancelar
              </Button>
              <Button onClick={onConfirm} disabled={busy}>
                Enviar
              </Button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
