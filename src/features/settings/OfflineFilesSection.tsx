import { useState } from 'react';
import { Button, Card } from '@/components/ui/primitives';
import { useClearOfflineFiles, useOfflineFiles } from '@/features/pwa/offlineFiles';
import { useSettingsStyles } from './useSettingsStyles';

const count = new Intl.NumberFormat('pt-BR');

/** Images and API answers kept for offline use, with a button to free the space. */
export function OfflineFilesSection() {
  const styles = useSettingsStyles();
  const offline = useOfflineFiles();
  const clear = useClearOfflineFiles();
  const [cleared, setCleared] = useState(false);

  // No Cache Storage (old browser, or http on a LAN): nothing to show.
  if (offline.isSuccess && offline.data === null) return null;

  const total = offline.data ? offline.data.files + offline.data.data : 0;

  return (
    <Card className={styles.group} aria-labelledby="settings-offline">
      <h2 id="settings-offline" className={styles.legend}>
        Arquivos para usar sem internet
      </h2>
      <div className={styles.body}>
        <p>
          Artes, sprites e dados dos Pokémon que você já viu ficam guardados para o app abrir mais
          rápido e funcionar offline.
        </p>
        <p className={styles.meta}>
          {offline.data
            ? total > 0
              ? `${count.format(offline.data.files)} imagens e fontes · ${count.format(offline.data.data)} consultas à PokéAPI`
              : 'Nada guardado no momento.'
            : 'Contando…'}
        </p>
        <div className={styles.actions}>
          <Button
            variant="soft"
            disabled={clear.isPending || total === 0}
            onClick={() => clear.mutate(undefined, { onSuccess: () => setCleared(true) })}
          >
            Liberar espaço
          </Button>
        </div>
        <div role="status" aria-live="polite" className={styles.noticeSlot}>
          {cleared && (
            <p className={styles.notice}>
              Pronto. Seus dados não foram tocados; as imagens voltam a ser baixadas quando
              aparecerem.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
