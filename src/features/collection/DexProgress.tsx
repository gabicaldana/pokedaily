import type { CSSProperties } from 'react';
import type { DexProgress as Progress } from '@/domain/collection';
import { Card } from '@/components/ui/primitives';
import { useDexStyles } from './useDexStyles';

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

export function DexProgress({ progress }: { progress: Progress }) {
  const styles = useDexStyles();
  const ratio = progress.total ? progress.discovered / progress.total : 0;
  return (
    <Card className={styles.progress}>
      <p className={styles.progressTitle}>
        <span className={styles.progressCount}>{progress.discovered}</span> de {progress.total}{' '}
        Pokémon descobertos
      </p>
      <span
        className={styles.progressTrack}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.discovered}
        aria-label="Progresso da Pokédex"
      >
        <span
          className={styles.progressFill}
          style={
            { '--pct': `${Math.max(ratio * 100, progress.discovered ? 1.5 : 0)}%` } as CSSProperties
          }
        />
      </span>
      <p className={styles.progressMeta}>
        {percent.format(ratio)} completa · {progress.captured}{' '}
        {progress.captured === 1 ? 'capturado' : 'capturados'} · {progress.favorites}{' '}
        {progress.favorites === 1 ? 'favorito' : 'favoritos'}
      </p>
    </Card>
  );
}
