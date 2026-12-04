import type { Streaks } from '@/domain/history';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Card } from '@/components/ui/primitives';
import { useHistoryStyles } from './useHistoryStyles';

function Stat({ icon, value, label }: { icon: IconName; value: number; label: string }) {
  const styles = useHistoryStyles();
  return (
    <div className={styles.stat}>
      <Icon name={icon} size={32} />
      <span className={styles.statValue}>{value}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

const days = (n: number) => (n === 1 ? '1 dia' : `${n} dias`);

/** Revealed days, current streak and best streak, plus a nudge for tomorrow. */
export function HistorySummary({
  streaks,
  revealedToday,
}: {
  streaks: Streaks;
  revealedToday: boolean;
}) {
  const styles = useHistoryStyles();
  const { current, longest, total } = streaks;
  const hint = revealedToday
    ? `Volte amanhã para chegar a ${days(current + 1)} seguidos.`
    : current > 0
      ? `Revele o Pokémon de hoje para manter sua sequência de ${days(current)}.`
      : 'Revele um Pokémon por dia para começar uma sequência.';

  return (
    <Card className={styles.summary}>
      <div className={styles.stats}>
        <Stat icon="calendar" value={total} label={total === 1 ? 'Revelado' : 'Revelados'} />
        <Stat icon="sparkles" value={current} label="Sequência" />
        <Stat icon="crown" value={longest} label="Recorde" />
      </div>
      <p className={styles.hint}>{hint}</p>
    </Card>
  );
}
