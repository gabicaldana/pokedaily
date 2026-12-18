import { Button, Card } from '@/components/ui/primitives';
import { useSettingsStyles } from '@/features/settings/useSettingsStyles';
import {
  noticeChoice,
  pushAvailability,
  PushPermissionDenied,
  type NoticeChoice,
} from './pushService';
import { isServerError, pushConfig, usePushActions, usePushDevice, usePushSync } from './usePush';

type NoticeKey = keyof NoticeChoice;

const NOTICES: { key: NoticeKey; name: string; description: string }[] = [
  {
    key: 'notifyMidnight',
    name: 'À meia-noite',
    description: 'Quando o Pokémon do dia chegar.',
  },
  {
    key: 'notifyMorning',
    name: 'Às 8h',
    description: 'Se você ainda não tiver revelado o de hoje.',
  },
  {
    key: 'notifyMission',
    name: 'Quando uma missão voltar',
    description: 'Na hora em que o Pokémon voltar da missão.',
  },
];

/** Ajustes > Notificações: turn the daily and mission notices on or off for this device. */
export function NotificationsSection() {
  const styles = useSettingsStyles();
  const device = usePushDevice();
  const sync = usePushSync();
  const { enable, disable, notices } = usePushActions();

  if (!pushConfig) return null;

  const availability = pushAvailability();
  const on = device.data != null;
  const busy = enable.isPending || disable.isPending;
  const serverDown =
    isServerError(sync.error) ||
    isServerError(enable.error) ||
    isServerError(notices.error) ||
    isServerError(disable.error);
  const otherError =
    enable.error && !isServerError(enable.error) && !(enable.error instanceof PushPermissionDenied)
      ? enable.error
      : null;

  return (
    <Card className={styles.group} aria-labelledby="settings-notifications">
      <h2 id="settings-notifications" className={styles.legend}>
        Notificações
      </h2>
      <div className={styles.body}>
        {availability === 'ios-install' && (
          <p>
            No iPhone e no iPad, as notificações só funcionam com o PokéDaily instalado na tela de
            início. Veja como em <strong>Instalar no celular</strong>, mais abaixo, e abra o app por
            lá.
          </p>
        )}
        {availability === 'unsupported' && (
          <p>Este navegador não recebe notificações do PokéDaily.</p>
        )}
        {availability === 'denied' && (
          <p>
            As notificações estão bloqueadas para o PokéDaily neste navegador. Para receber os
            avisos, libere nas configurações do navegador e volte aqui.
          </p>
        )}

        {availability === 'ok' && !on && (
          <>
            <p>
              Receba um aviso neste aparelho quando o Pokémon do dia chegar e quando uma missão
              voltar.
            </p>
            <div className={styles.actions}>
              <Button disabled={busy || device.isPending} onClick={() => enable.mutate()}>
                Ativar notificações
              </Button>
            </div>
          </>
        )}

        {availability === 'ok' && on && device.data && (
          <>
            <fieldset className={styles.toggles}>
              <legend className="visually-hidden">Avisos</legend>
              {NOTICES.map((n) => {
                const choice = noticeChoice(device.data!);
                const checked = choice[n.key];
                return (
                  <label
                    key={n.key}
                    className={`${styles.option} ${styles.toggle} ${checked ? styles.selected : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => notices.mutate({ ...choice, [n.key]: e.target.checked })}
                      className="visually-hidden"
                    />
                    <span className={styles.text}>
                      <span className={styles.name}>{n.name}</span>
                      <span className={styles.description}>{n.description}</span>
                    </span>
                    <span className={`${styles.check} ${styles.box}`} aria-hidden="true" />
                  </label>
                );
              })}
            </fieldset>
            <div className={styles.actions}>
              <Button variant="soft" disabled={busy} onClick={() => disable.mutate()}>
                Desativar notificações
              </Button>
            </div>
          </>
        )}

        <div role="status" aria-live="polite" className={styles.noticeSlot}>
          {serverDown && (
            <p className={styles.noticeError}>
              Não foi possível falar com o servidor de notificações. Tente de novo mais tarde.
            </p>
          )}
          {otherError && <p className={styles.noticeError}>{otherError.message}</p>}
        </div>

        <p className={styles.meta}>
          Para enviar os avisos, o servidor guarda só o endereço de notificação deste aparelho, o
          fuso horário, o dia da última revelação e, enquanto houver missão, a hora em que ela volta
          e o texto do aviso, com o nome do Pokémon. Nada mais da sua coleção.
        </p>
      </div>
    </Card>
  );
}
