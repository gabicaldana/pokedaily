import { versionInfo } from '@/domain/games';
import type { GameEntry } from '@/domain/models';
import { Card } from '@/components/ui/primitives';
import { useDetailStyles } from './useDetailStyles';

interface Merged {
  text: string;
  lang: string;
  labels: string[];
  order: number;
}

/** Same text in several versions (e.g. Red and Blue) becomes one entry. */
function mergeEntries(entries: readonly GameEntry[]): Merged[] {
  const byText = new Map<string, Merged>();
  for (const e of entries) {
    const info = versionInfo(e.version);
    if (!info) continue;
    const key = e.text.toLowerCase();
    const existing = byText.get(key);
    if (existing) {
      if (!existing.labels.includes(info.label)) existing.labels.push(info.label);
      existing.order = Math.min(existing.order, info.order);
    } else {
      byText.set(key, { text: e.text, lang: e.lang, labels: [info.label], order: info.order });
    }
  }
  return [...byText.values()].sort((a, b) => a.order - b.order);
}

export function GameEntries({ entries }: { entries: GameEntry[] }) {
  const styles = useDetailStyles();
  const merged = mergeEntries(entries);
  if (merged.length === 0) return null;
  const english = merged.some((m) => !m.lang.startsWith('pt'));

  return (
    <Card>
      <details className={styles.entries}>
        <summary className={styles.entriesSummary}>
          <span className={styles.heading}>Textos da Pokédex nos jogos</span>
          <span className={styles.count}>{merged.length}</span>
        </summary>
        {english && (
          <p className={styles.lead}>
            Nenhum jogo principal saiu em português até agora, então estes são os textos originais
            em inglês.
          </p>
        )}
        <ul className={styles.entryList}>
          {merged.map((m) => (
            <li key={m.text} className={styles.entry}>
              <p className={styles.entryGames}>{m.labels.join(' · ')}</p>
              <p className={styles.entryText} lang={m.lang}>
                {m.text}
              </p>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
