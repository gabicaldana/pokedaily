import { useState } from 'react';
import { Button, Card } from '@/components/ui/primitives';
import { useSkinStyles } from '@/theme/useSkin';
import { pushAvailability, PushPermissionDenied } from './pushService';
import { isServerError, pushConfig, usePushActions, usePushDevice } from './usePush';
import pastelStyles from './PushInvite.pastel.module.css';
import pixelStyles from './PushInvite.pixel.module.css';

/** Set once the invite was answered (either button): it never shows again on this device. */
export const PUSH_INVITE_KEY = 'pokedaily:push-invite';

function readInviteDone(): boolean {
  try {
    return localStorage.getItem(PUSH_INVITE_KEY) !== null;
  } catch {
    return false;
  }
}

function markInviteDone(): void {
  try {
    localStorage.setItem(PUSH_INVITE_KEY, 'done');
  } catch {
    // Private mode or storage full: the invite may show again, which is harmless.
  }
}

/**
 * Today screen, after the reveal: a one-time invite to turn the daily notices on. Only
 * when this browser can get them and they aren't on yet.
 */
export function PushInvite() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const device = usePushDevice();
  const { enable } = usePushActions();
  const [done, setDone] = useState(readInviteDone);

  if (!pushConfig || done || device.isPending || device.data) return null;
  if (pushAvailability() !== 'ok') return null;

  const close = () => {
    markInviteDone();
    setDone(true);
  };
  const activate = () =>
    enable.mutate(undefined, {
      onSuccess: close,
      // A "no" to the browser's question also answers the invite. With the server down the
      // device is already saved and the next sync (when the app opens) finishes the job.
      onError: (error) => {
        if (error instanceof PushPermissionDenied || isServerError(error)) close();
      },
    });

  // Left: the worker wasn't ready yet. The invite stays so the user can try again.
  const error = enable.error;
  const message =
    error && !(error instanceof PushPermissionDenied) && !isServerError(error)
      ? error.message
      : null;

  return (
    <Card className={styles.invite} aria-labelledby="push-invite-title">
      <p id="push-invite-title" className={styles.question}>
        Quer ser avisado quando o próximo Pokémon chegar?
      </p>
      <div className={styles.actions}>
        <Button disabled={enable.isPending} onClick={activate}>
          Ativar
        </Button>
        <Button variant="soft" disabled={enable.isPending} onClick={close}>
          Agora não
        </Button>
      </div>
      {message && (
        <p role="status" className={styles.error}>
          {message}
        </p>
      )}
    </Card>
  );
}
