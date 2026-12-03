import { useState } from 'react';
import { versionInfo } from '@/domain/games';
import type { GameEntry } from '@/domain/models';
import { Card } from '@/components/ui/primitives';
import { useDetailStyles } from './useDetailStyles';

interface Merged {
  text: string;
  lang: string;
  original?: string;
  translated: boolean;
  labels: string[];
  order: number;
}

/** Same text in several versions (e.g. Red and Blue) becomes one entry. */
function mergeEntries(entries: readonly GameEntry[]): Merged[] {
  const byText = new Map<string, Merged>();
  for (const e of entries) {
    const info = versionInfo(e.version);
    if (!info) continue;
    const key = (e.original ?? e.text).toLowerCase();
    const existing = byText.get(key);
    if (existing) {
      if (!existing.labels.includes(info.label)) existing.labels.push(info.label);
      existing.order = Math.min(existing.order, info.order);
    } else {
      byText.set(key, {
        text: e.text,
        lang: e.lang,
        original: e.original,
        translated: e.translated ?? false,
        labels: [info.label],
        order: info.order,
      });
    }
  }
  return [...byText.values()].sort((a, b) => a.order - b.order);
}

export function GameEntries({ entries }: { entries: GameEntry[] }) {
  const styles = useDetailStyles();
  const [showOriginal, setShowOriginal] = useState(false);
  const merged = mergeEntries(entries);
  if (merged.length === 0) return null;

  const anyTranslated = merged.some((m) => m.translated);
  const anyOriginal = merged.some((m) => m.original);
  const stillEnglish = merged.some((m) => !m.lang.startsWith('pt'));

  return (
    <Card>
      <details className={styles.entries}>
        <summary className={styles.entriesSummary}>
          <span className={styles.heading}>Textos da Pokédex nos jogos</span>
          <span className={styles.count}>{merged.length}</span>
        </summary>
        {anyTranslated ? (
          <p className={styles.lead}>
            Nenhum jogo principal saiu em português até agora. Os textos foram traduzidos pelo
            PokéDaily a partir do original em inglês; os que coincidem com o Pokémon GO usam a
            versão oficial brasileira.
          </p>
        ) : (
          stillEnglish && (
            <p className={styles.lead}>
              Nenhum jogo principal saiu em português até agora, então estes são os textos originais
              em inglês.
            </p>
          )
        )}
        {anyOriginal && (
          <button
            type="button"
            className={styles.toggle}
            aria-pressed={showOriginal}
            onClick={() => setShowOriginal((v) => !v)}
          >
            {showOriginal ? 'Ver em português' : 'Ver originais em inglês'}
          </button>
        )}
        <ul className={styles.entryList}>
          {merged.map((m) => {
            const original = showOriginal && m.original;
            return (
              <li key={m.original ?? m.text} className={styles.entry}>
                <p className={styles.entryGames}>
                  {m.labels.join(' · ')}
                  {!original && !m.translated && m.original && (
                    <span className={styles.official}> · texto oficial do Pokémon GO</span>
                  )}
                </p>
                <p className={styles.entryText} lang={original ? 'en' : m.lang}>
                  {original || m.text}
                </p>
              </li>
            );
          })}
        </ul>
      </details>
    </Card>
  );
}
