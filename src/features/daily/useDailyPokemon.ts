import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sameEntry } from '@/domain/extraDraws';
import type { HistoryEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { getTodayKey } from '@/lib/date';
import { pushSyncQueryKey } from '@/features/notifications/usePush';
import { getStorage } from '@/services/storage/idbStorage';
import { buyExtraReveal, ensureDailyEntry, markRevealed } from './dailyService';

export const dailyQueryKey = (dateKey: string) => ['daily', dateKey] as const;

/** Current local date key; refreshes when the app regains focus or the clock passes midnight. */
export function useTodayKey(): string {
  const [key, setKey] = useState(getTodayKey);
  useEffect(() => {
    const refresh = () => setKey(getTodayKey());
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return key;
}

export function useDailyEntry() {
  const dateKey = useTodayKey();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: dailyQueryKey(dateKey),
    queryFn: async () => {
      const entry = await ensureDailyEntry(getStorage(), dateKey, speciesIndex);
      // The draw may have added history/collection rows the Pokédex has cached.
      void queryClient.invalidateQueries({ queryKey: ['history'] });
      void queryClient.invalidateQueries({ queryKey: ['collection'] });
      return entry;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
  return { ...query, dateKey };
}

/**
 * Reveals a draw. Today's reveal puts the Pokémon in the Pokédex; `late` reveals (a
 * missed day opened from the History) only show who it would have been.
 */
function useReveal(late: boolean) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: HistoryEntry) => markRevealed(getStorage(), entry, late),
    onSuccess: (updated) => {
      queryClient.setQueryData(dailyQueryKey(updated.dateKey), updated);
      // Update the cached history right away, so screens derived from it (capture
      // button, Pokédex, History) switch without waiting for a refetch.
      queryClient.setQueryData<HistoryEntry[]>(['history'], (history) =>
        history?.map((e) => (sameEntry(e, updated) ? updated : e)),
      );
      void queryClient.invalidateQueries({ queryKey: ['history'] });
      // Revealing on time may have given the companion its bond day.
      void queryClient.invalidateQueries({ queryKey: ['companion'] });
      void queryClient.invalidateQueries({ queryKey: ['collection'] });
      // Today's reveal: the server can skip the 8h notice.
      if (!late) void queryClient.invalidateQueries({ queryKey: pushSyncQueryKey });
    },
  });
}

export const useRevealDaily = () => useReveal(false);
export const useRevealMissedDay = () => useReveal(true);

/**
 * Buys an extra reveal for `dateKey` (today), with coins or with a gift: the new
 * Pokémon, the coins, the gifts left and the Pokédex all follow from the saved entry.
 */
export function useBuyExtraReveal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dateKey, gift = false }: { dateKey: string; gift?: boolean }) =>
      buyExtraReveal(getStorage(), dateKey, speciesIndex, new Date(), { gift }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['history'] }),
        queryClient.invalidateQueries({ queryKey: ['collection'] }),
      ]),
  });
}
