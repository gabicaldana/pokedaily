import { PageHeader } from '@/components/ui/PageHeader';
import { Button, Card } from '@/components/ui/primitives';
import { PokeBallMarkPastel } from '@/components/brand/LogoPastel';
import { PokeBallMark } from '@/components/brand/LogoPixel';
import { promptInstall } from '@/features/pwa/installPrompt';
import { useInstallState } from '@/features/pwa/usePwa';
import type { Skin } from '@/theme/skins';
import { AboutSection } from '@/features/settings/AboutSection';
import { DataSection } from '@/features/settings/DataSection';
import { GiftCodeSection } from '@/features/gifts/GiftCodeSection';
import { ModerationSection } from '@/features/gifts/ModerationSection';
import { NotificationsSection } from '@/features/notifications/NotificationsSection';
import { OfflineFilesSection } from '@/features/settings/OfflineFilesSection';
import { useSettingsStyles } from '@/features/settings/useSettingsStyles';
import { useSkin } from '@/theme/useSkin';

const OPTIONS: { skin: Skin; name: string; description: string }[] = [
  {
    skin: 'pixel',
    name: 'Pixel art',
    description: 'Estilo de jogo portátil, com sprites e ícones pixelados.',
  },
  {
    skin: 'pastel',
    name: 'Clássico',
    description: 'Visual suave e arredondado, com as artes oficiais.',
  },
];

export function SettingsPage() {
  const styles = useSettingsStyles();
  const { skin, setSkin } = useSkin();
  const install = useInstallState();

  return (
    <>
      <PageHeader title="Ajustes" />
      <Card as="fieldset" className={styles.group}>
        <legend className={styles.legend}>Visual do app</legend>
        <div className={styles.options}>
          {OPTIONS.map((o) => (
            <label
              key={o.skin}
              className={`${styles.option} ${skin === o.skin ? styles.selected : ''}`}
            >
              <input
                type="radio"
                name="skin"
                value={o.skin}
                checked={skin === o.skin}
                onChange={() => setSkin(o.skin)}
                className="visually-hidden"
              />
              <span className={styles.preview} aria-hidden="true">
                {o.skin === 'pixel' ? <PokeBallMark size={48} /> : <PokeBallMarkPastel size={44} />}
              </span>
              <span className={styles.text}>
                <span className={styles.name}>{o.name}</span>
                <span className={styles.description}>{o.description}</span>
              </span>
              <span className={styles.check} aria-hidden="true" />
            </label>
          ))}
        </div>
        <p className={styles.note}>A escolha fica salva neste aparelho.</p>
      </Card>

      <NotificationsSection />
      <GiftCodeSection />
      <ModerationSection />
      <DataSection />

      <Card className={styles.group}>
        <h2 className={styles.legend}>Instalar no celular</h2>
        <div className={styles.install}>
          {install.kind === 'installed' && <p>O PokéDaily já está instalado neste aparelho.</p>}
          {install.kind === 'available' && (
            <>
              <p>Adicione o PokéDaily à tela inicial e abra como um app, até sem internet.</p>
              <Button onClick={() => void promptInstall()}>Instalar app</Button>
            </>
          )}
          {install.kind === 'ios' && (
            <ol className={styles.steps}>
              <li>Abra este site no Safari.</li>
              <li>
                Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).
              </li>
              <li>
                Escolha <strong>Adicionar à Tela de Início</strong>.
              </li>
            </ol>
          )}
          {install.kind === 'manual' && (
            <p>
              No menu do navegador, toque em <strong>Instalar app</strong> ou{' '}
              <strong>Adicionar à tela inicial</strong>.
            </p>
          )}
        </div>
      </Card>

      <OfflineFilesSection />
      <AboutSection />
    </>
  );
}
