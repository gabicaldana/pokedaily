import type { Curiosity } from '@/domain/curiosities';
import type { LocalizedText, Pokemon, Species } from '@/domain/models';
import { formatHeight, formatWeight } from '@/lib/format';
import { Card } from '@/components/ui/primitives';
import { PixelIcon, type PixelIconName } from '@/components/ui/PixelIcon';
import styles from './InfoCards.pixel.module.css';

export function QuickFactsPixel({ pokemon, species }: { pokemon: Pokemon; species: Species }) {
  const facts: { label: string; value: string; icon: PixelIconName }[] = [
    { label: 'Altura', value: formatHeight(pokemon.heightDm), icon: 'ruler' },
    { label: 'Peso', value: formatWeight(pokemon.weightHg), icon: 'weight' },
    { label: 'Geração', value: `${species.generation}ª`, icon: 'calendar' },
  ];
  return (
    <dl className={styles.facts}>
      {facts.map((f) => (
        <div key={f.label} className={styles.fact}>
          <PixelIcon name={f.icon} size={32} className={styles.factIcon} />
          <dt className={styles.factLabel}>{f.label}</dt>
          <dd className={styles.factValue}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Pokédex entry shown as an RPG dialogue box, with a speaker plate and a blinking cursor. */
export function FlavorTextCardPixel({ text }: { text: LocalizedText | null }) {
  if (!text) return null;
  const inPortuguese = text.lang.toLowerCase().startsWith('pt');
  return (
    <figure className={styles.dialog}>
      <figcaption className={styles.speaker}>Pokédex</figcaption>
      <blockquote className={styles.quote} lang={text.lang}>
        {text.text}
      </blockquote>
      {!inPortuguese && <p className={styles.note}>Texto original em inglês.</p>}
      <span className={styles.cursor} aria-hidden="true" />
    </figure>
  );
}

export function CuriosityListPixel({ items }: { items: Curiosity[] }) {
  if (items.length === 0) return null;
  return (
    <Card>
      <h3 className={styles.heading}>Curiosidades</h3>
      <ul className={styles.curiosities}>
        {items.map((c) => (
          <li key={c.id} className={styles.curiosity}>
            <span className={styles.curiosityIcon}>
              <PixelIcon name={c.icon} size={32} />
            </span>
            <span>{c.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
