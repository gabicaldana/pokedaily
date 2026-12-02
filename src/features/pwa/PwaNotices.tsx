import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useSkinStyles } from '@/theme/useSkin';
import { useOnline } from './usePwa';
import pastelStyles from './PwaNotices.pastel.module.css';
import pixelStyles from './PwaNotices.pixel.module.css';

const UPDATE_CHECK_MS = 30 * 60 * 1000;
const OFFLINE_READY_MS = 4000;

/**
 * Service-worker lifecycle UI: "new version" prompt, a short "works offline"
 * confirmation on first install, and a banner while the device is offline.
 */
export function PwaNotices() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const online = useOnline();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Look for new deploys periodically and whenever the app comes back to the foreground.
      const check = () => {
        if (navigator.onLine) void registration.update();
      };
      setInterval(check, UPDATE_CHECK_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    const t = setTimeout(() => setOfflineReady(false), OFFLINE_READY_MS);
    return () => clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  return (
    <div className={styles.stack} aria-live="polite">
      {!online && (
        <p className={`${styles.notice} ${styles.offline}`} role="status">
          <Icon name="cloud" size={32} />
          <span>Sem internet. Mostrando o que já está salvo no aparelho.</span>
        </p>
      )}
      {needRefresh && (
        <div className={styles.notice} role="alert">
          <Icon name="sparkles" size={32} />
          <span className={styles.text}>Tem uma versão nova do PokéDaily!</span>
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setNeedRefresh(false)}>
              Depois
            </Button>
            <Button onClick={() => void updateServiceWorker(true)}>Atualizar</Button>
          </div>
        </div>
      )}
      {offlineReady && !needRefresh && (
        <p className={styles.notice} role="status">
          <Icon name="ball" size={32} />
          <span>Pronto! O app agora também funciona offline.</span>
        </p>
      )}
    </div>
  );
}
