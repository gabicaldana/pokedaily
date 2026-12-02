import { LogoArt, type LogoVariant } from '@/components/brand/Logo';
import type { Biome } from '@/domain/habitat';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import styles from './BrandLabPage.module.css';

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

const OPTIONS: { variant: LogoVariant; name: string; idea: string }[] = [
  {
    variant: 'sprout',
    name: 'A · Broto',
    idea: 'Um broto nasce a cada dia. O acento do "é" é uma folhinha.',
  },
  { variant: 'sun', name: 'B · Sol', idea: 'Um novo dia nascendo. O pingo do "i" é um solzinho.' },
  {
    variant: 'seal',
    name: 'C · Selo',
    idea: 'Selo compacto, estilo etiqueta de app, com estrelinha.',
  },
];

/** Dev-only page to compare logo options side by side. */
export function BrandLabPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Opções de marca</h1>
      {OPTIONS.map((o) => (
        <section key={o.variant} className={styles.option}>
          <p className={styles.name}>{o.name}</p>
          <div className={styles.row}>
            <LogoArt variant={o.variant} />
          </div>
          <div className={`${styles.row} ${styles.big}`}>
            <LogoArt variant={o.variant} />
          </div>
          <div className={`${styles.row} ${styles.dark}`}>
            <LogoArt variant={o.variant} />
          </div>
          <p className={styles.idea}>{o.idea}</p>
        </section>
      ))}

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
