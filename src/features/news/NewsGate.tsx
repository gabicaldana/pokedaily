import { useEffect, useRef, useState } from 'react';
import { useHistory } from '@/features/collection/queries';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { RELEASES, type Release } from './changelog';
import { NewsDialog } from './NewsDialog';
import { markNewsSeen, readNewsSeen, unseenReleases } from './newsSeen';

/**
 * Shows "Oba! Nova atualização!" once, on the first opening after a new version. A new
 * install sees nothing: someone counts as having used the app before if a day earlier
 * than today is in the history (today's draw is saved on opening, so it can't tell).
 */
export function NewsGate() {
  const history = useHistory();
  const todayKey = useTodayKey();
  const [releases, setReleases] = useState<Release[] | null>(null);
  const decided = useRef(false);

  useEffect(() => {
    const latest = RELEASES[0];
    if (decided.current || !history.data || !latest) return;
    decided.current = true;
    const seen = readNewsSeen();
    const usedBefore = history.data.some((h) => h.dateKey < todayKey);
    const unseen = unseenReleases(RELEASES, seen, usedBefore);
    if (unseen.length > 0) setReleases(unseen);
    else if (seen === null) markNewsSeen(latest.version);
  }, [history.data, todayKey]);

  if (!releases) return null;
  return (
    <NewsDialog
      releases={releases}
      celebrate
      onClose={() => {
        if (RELEASES[0]) markNewsSeen(RELEASES[0].version);
        setReleases(null);
      }}
    />
  );
}
