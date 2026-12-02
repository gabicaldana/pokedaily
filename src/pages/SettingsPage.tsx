import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/primitives';
import { SproutMark } from '@/components/brand/LogoPastel';
import { PokeBallMark } from '@/components/brand/LogoPixel';
import type { Skin } from '@/theme/skins';
import { useSkin, useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './SettingsPage.pastel.module.css';
import pixelStyles from './SettingsPage.pixel.module.css';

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
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const { skin, setSkin } = useSkin();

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
                {o.skin === 'pixel' ? <PokeBallMark size={48} /> : <SproutMark size={44} />}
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
    </>
  );
}
