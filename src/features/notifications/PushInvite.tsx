import { useState } from 'react';
import { Button, Card } from '@/components/ui/primitives';
import { useSkinStyles } from '@/theme/useSkin';
import { pushAvailability, PushPermissionDenied } from './pushService';
import { isServerError, pushConfig, usePushActions, usePushDevice } from './usePush';
import pastelStyles from './PushInvite.pastel.module.css';
import pixelStyles from './PushInvite.pixel.module.css';

/**
 * Set once an invite was answered (either button): it never shows again on this device.
 * Today's invite and the Missões one are answered separately.
 */
export const PUSH_INVITE_KEY = 'pokedaily:push-invite';
export const MISSION_INVITE_KEY = 'pokedaily:push-invite-missions';

function readInviteDone(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function markInviteDone(key: string): void {
  try {
    localStorage.setItem(key, 'done');
  } catch {
    // Private mode or storage full: the invite may show again, which is harmless.
  }
}

const INVITES = {
  today: { key: PUSH_INVITE_KEY, question: 'Quer ser avisado quando o próximo Pokémon chegar?' },
  missions: { key: MISSION_INVITE_KEY, question: 'Quer ser avisado quando a missão voltar?' },
} as const;

/**
 * A one-time invite to turn the notices on (all of them: Ajustes picks which): on Today
 * after the reveal, and on Missões once a mission is out. Only when this browser can get
 * them and they aren't on yet.
 */
export function PushInvite({ on = 'today' }: { on?: keyof typeof INVITES }) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const device = usePushDevice();
  const { enable } = usePushActions();
  const invite = INVITES[on];
  const [done, setDone] = useState(() => readInviteDone(invite.key));

  if (!pushConfig || done || device.isPending || device.data) return null;
  if (pushAvailability() !== 'ok') return null;

  const close = () => {
    markInviteDone(invite.key);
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
        {invite.question}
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
