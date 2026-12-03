import type { PokemonType } from '@/domain/models';
import { defensiveMatchups } from '@/domain/typeChart';
import { Card } from '@/components/ui/primitives';
import { TypeBadge } from '../badges';
import { useDetailStyles } from './useDetailStyles';

const MULTIPLIER_LABELS: Record<number, string> = { 4: '×4', 2: '×2', 0.5: '×0,5', 0.25: '×0,25' };

export function TypeMatchups({ types }: { types: PokemonType[] }) {
  const styles = useDetailStyles();
  const m = defensiveMatchups(types);
  const groups = [
    { title: 'Fraquezas', items: m.weak },
    { title: 'Resistências', items: m.resist },
    { title: 'Imunidades', items: m.immune.map((type) => ({ type, multiplier: 0 })) },
  ].filter((g) => g.items.length > 0);

  return (
    <Card>
      <h3 className={styles.heading}>Fraquezas e resistências</h3>
      <p className={styles.lead}>Dano que cada tipo de golpe causa neste Pokémon.</p>
      <div className={styles.matchups}>
        {groups.map((g) => (
          <section key={g.title} className={styles.matchGroup} aria-label={g.title}>
            <h4 className={styles.subheading}>{g.title}</h4>
            <ul className={styles.matchList}>
              {g.items.map((item) => (
                <li key={item.type} className={styles.matchItem}>
                  <TypeBadge type={item.type} size="sm" />
                  <span className={styles.multiplier}>
                    {MULTIPLIER_LABELS[item.multiplier] ?? '×0'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Card>
  );
}
