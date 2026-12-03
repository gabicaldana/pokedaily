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
  const translatedTexts = infos.some((a) => a.info.description?.translated);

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
      {(englishNames || englishTexts || translatedTexts) && (
        <p className={styles.note}>
          {[
            translatedTexts &&
              'Descrições traduzidas pelo PokéDaily (ainda não há texto oficial em português).',
            englishTexts && 'Descrições sem tradução aparecem no original em inglês.',
            englishNames &&
              'Habilidades sem nome oficial em português aparecem com o nome original em inglês.',
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
      )}
    </Card>
  );
}
