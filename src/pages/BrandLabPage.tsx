import { LogoArt as PastelLogoArt } from '@/components/brand/LogoPastel';
import { LogoArt, PokeBallMark, type BallVariant } from '@/components/brand/LogoPixel';
import { Icon } from '@/components/ui/Icon';
import { PIXEL_ICON_NAMES } from '@/components/pixel/icons';
import type { Biome } from '@/domain/habitat';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import pastelStyles from './BrandLabPage.pastel.module.css';
import pixelStyles from './BrandLabPage.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

const BIOMES: Biome[] = [
  'grassland',
  'forest',
  'mountain',
  'cave',
  'sea',
  'waters-edge',
  'urban',
  'rough-terrain',
  'rare',
  'snow',
  'volcano',
  'night',
  'sky',
];

const OPTIONS: { variant: BallVariant; name: string; idea: string }[] = [
  { variant: 'green', name: 'A · Verde', idea: 'Poké Bola na cor da marca (padrão).' },
  { variant: 'teal', name: 'B · Azul-piscina', idea: 'Variação mais fria, conversa com a água.' },
  { variant: 'classic', name: 'C · Clássica', idea: 'Vermelha tradicional, para comparação.' },
];

/** Dev-only page to review the brand, the pixel icon set and the habitat scenes. */
export function BrandLabPage() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Marca</h1>
      {OPTIONS.map((o) => (
        <section key={o.variant} className={styles.option}>
          <p className={styles.name}>{o.name}</p>
          <div className={styles.row}>
            <LogoArt variant={o.variant} />
          </div>
          <div className={`${styles.row} ${styles.marks}`}>
            <PokeBallMark variant={o.variant} size={16} />
            <PokeBallMark variant={o.variant} size={32} />
            <PokeBallMark variant={o.variant} size={64} />
            <PokeBallMark variant={o.variant} size={96} />
          </div>
          <p className={styles.idea}>{o.idea}</p>
        </section>
      ))}

      <section className={styles.option}>
        <p className={styles.name}>Marca do visual clássico</p>
        <div className={styles.row}>
          <PastelLogoArt variant="sprout" />
        </div>
      </section>

      <h2 className={styles.title}>Ícones (visual atual)</h2>
      <section className={`${styles.option} ${styles.icons}`}>
        {PIXEL_ICON_NAMES.map((n) => (
          <figure key={n} className={styles.icon}>
            <Icon name={n} size={48} />
            <figcaption>{n}</figcaption>
          </figure>
        ))}
      </section>

      <h2 className={styles.title}>Cenários de habitat</h2>
      <div className={styles.scenes}>
        {BIOMES.map((b) => (
          <figure key={b} className={styles.sceneCard}>
            <HabitatScene biome={b} />
            <figcaption className={styles.sceneName}>{b}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
