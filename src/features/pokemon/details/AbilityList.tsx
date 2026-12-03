import type { Pokemon } from '@/domain/models';
import { Card, Skeleton } from '@/components/ui/primitives';
import { useTerms } from '../queries';
import { useDetailStyles } from './useDetailStyles';

export function AbilityList({ abilities }: { abilities: Pokemon['abilities'] }) {
  const styles = useDetailStyles();
  const terms = useTerms().data;
  const infos = terms ? abilities.map((a) => ({ ...a, info: terms.ability(a.name) })) : [];
  const englishNames = infos.some((a) => a.info.label.lang === 'en');
  const englishTexts = infos.some((a) => a.info.description?.lang === 'en');

  return (
    <Card>
      <h3 className={styles.heading}>Habilidades</h3>
      {!terms ? (
        <Skeleton height={96} />
      ) : (
        <ul className={styles.abilities}>
          {infos.map(({ name, hidden, info }) => (
            <li key={name} className={styles.ability}>
              <p className={styles.abilityHead}>
                <strong className={styles.abilityName} lang={info.label.lang}>
                  {info.label.text}
                </strong>
                {hidden && <span className={styles.tag}>Oculta</span>}
              </p>
              {info.description && (
                <p className={styles.abilityText} lang={info.description.lang}>
                  {info.description.text}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {(englishNames || englishTexts) && (
        <p className={styles.note}>
          {englishNames && englishTexts
            ? 'Ainda não existem nomes nem descrições oficiais em português para estas habilidades, então mostramos o original em inglês.'
            : englishNames
              ? 'Habilidades sem nome oficial em português aparecem com o nome original em inglês.'
              : 'Ainda não existe texto oficial em português para as descrições, então mostramos o original em inglês.'}
        </p>
      )}
    </Card>
  );
}
