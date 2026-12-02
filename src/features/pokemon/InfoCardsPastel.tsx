import type { CSSProperties } from 'react';
import type { Curiosity } from '@/domain/curiosities';
import type { LocalizedText, Pokemon, Species } from '@/domain/models';
import { formatHeight, formatWeight } from '@/lib/format';
import { Card } from '@/components/ui/primitives';
import { CuteIcon, type CuteIconName } from '@/components/ui/CuteIcon';
import { Icon } from '@/components/ui/Icon';
import styles from './InfoCards.pastel.module.css';

/** Rotating pastel pairs (bubble background / icon tint / icon ink). */
const BUBBLES = [
  { bg: 'var(--brand-50)', tint: 'var(--brand-200)', ink: 'var(--brand-700)' },
  { bg: 'var(--highlight-100)', tint: 'var(--highlight-200)', ink: '#80600f' },
  { bg: 'var(--accent-100)', tint: 'var(--accent-200)', ink: '#256579' },
  { bg: '#fdf0e6', tint: '#fbd3b5', ink: '#99502a' },
];

const bubbleStyle = (i: number) => {
  const b = BUBBLES[i % BUBBLES.length]!;
  return { '--bubble-bg': b.bg, '--icon-tint': b.tint, color: b.ink } as CSSProperties;
};

export function QuickFactsPastel({ pokemon, species }: { pokemon: Pokemon; species: Species }) {
  const facts: { label: string; value: string; icon: CuteIconName }[] = [
    { label: 'Altura', value: formatHeight(pokemon.heightDm), icon: 'ruler' },
    { label: 'Peso', value: formatWeight(pokemon.weightHg), icon: 'weight' },
    { label: 'Geração', value: `${species.generation}ª`, icon: 'calendar' },
  ];
  return (
    <dl className={styles.facts}>
      {facts.map((f, i) => (
        <div key={f.label} className={styles.fact}>
          <span className={styles.factIcon} style={bubbleStyle(i)}>
            <CuteIcon name={f.icon} size={22} />
          </span>
          <dt className={styles.factLabel}>{f.label}</dt>
          <dd className={styles.factValue}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FlavorTextCardPastel({ text }: { text: LocalizedText | null }) {
  if (!text) return null;
  const inPortuguese = text.lang.toLowerCase().startsWith('pt');
  return (
    <Card className={styles.flavor}>
      <h3 className={styles.heading}>A Pokédex diz…</h3>
      <blockquote className={styles.quote} lang={text.lang}>
        {text.text}
      </blockquote>
      {!inPortuguese && <p className={styles.note}>Texto original em inglês.</p>}
    </Card>
  );
}

export function CuriosityListPastel({ items }: { items: Curiosity[] }) {
  if (items.length === 0) return null;
  return (
    <Card>
      <h3 className={styles.heading}>Curiosidades</h3>
      <ul className={styles.curiosities}>
        {items.map((c, i) => (
          <li key={c.id} className={styles.curiosity}>
            <span className={styles.curiosityIcon} style={bubbleStyle(i)}>
              <Icon name={c.icon} size={30} />
            </span>
            <span>{c.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
