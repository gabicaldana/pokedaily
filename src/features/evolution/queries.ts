import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getTodayKey } from '@/lib/date';
import { getStorage } from '@/services/storage/idbStorage';
import { collectionKeys } from '@/features/collection/queries';
import { companionKey } from '@/features/companion/queries';
import { evolvePokemon } from './evolutionService';

/** Local hour, refreshed every minute (time-of-day evolutions follow the device clock). */
export function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return hour;
}

/** Evolves a captured Pokémon; the result says what changed (for the animation). */
export function useEvolve() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ from, to }: { from: number; to: number }) =>
      evolvePokemon(getStorage(), from, to, getTodayKey(), new Date().getHours()),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.collection }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.evolutions }),
        queryClient.invalidateQueries({ queryKey: companionKey }),
      ]),
  });
}
