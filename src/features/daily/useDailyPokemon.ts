import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { HistoryEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { getTodayKey } from '@/lib/date';
import { getStorage } from '@/services/storage/idbStorage';
import { ensureDailyEntry, markRevealed } from './dailyService';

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

export function useRevealDaily() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: HistoryEntry) => markRevealed(getStorage(), entry),
    onSuccess: (updated) => {
      queryClient.setQueryData(dailyQueryKey(updated.dateKey), updated);
      void queryClient.invalidateQueries({ queryKey: ['history'] });
    },
  });
}
