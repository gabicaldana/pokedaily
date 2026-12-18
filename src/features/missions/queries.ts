import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isBack, type MissionPlaceId } from '@/domain/missions';
import type { MissionKey } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { collectionKeys, useMissions } from '@/features/collection/queries';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { pushSyncQueryKey } from '@/features/notifications/usePush';
import { getStorage } from '@/services/storage/idbStorage';
import { claimMission, sendMission } from './missionService';

/** The current time, updated every `everyMs` (the mission timers). */
export function useNow(everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

/** True when a mission (day or night) is back and what it brought hasn't been opened. */
export function useMissionBack(): boolean {
  const missions = useMissions().data;
  const now = useNow();
  return !!missions?.some((m) => m.claimedAt === undefined && isBack(m, now));
}

export function useSendMission() {
  const queryClient = useQueryClient();
  const todayKey = useTodayKey();
  return useMutation({
    mutationFn: ({ place, pokemonId }: { place: MissionPlaceId; pokemonId: number }) =>
      sendMission(getStorage(), todayKey, place, pokemonId, speciesIndex),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.missions }),
        // The server learns when it is back, to send the notice then.
        queryClient.invalidateQueries({ queryKey: pushSyncQueryKey }),
      ]),
  });
}

export function useClaimMission() {
  const queryClient = useQueryClient();
  const todayKey = useTodayKey();
  return useMutation({
    mutationFn: (key: MissionKey) => claimMission(getStorage(), key, todayKey, speciesIndex),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.missions }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.collection }),
        // Opened before the notice went out: the server drops it.
        queryClient.invalidateQueries({ queryKey: pushSyncQueryKey }),
      ]),
  });
}

/** "15h30" in the device's time zone. */
export function clockLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Time left until `iso`: "2h14", "45 min", "menos de 1 min". */
export function timeLeftLabel(iso: string, now: Date): string {
  const minutes = Math.ceil((Date.parse(iso) - now.getTime()) / 60_000);
  if (minutes <= 1) return 'menos de 1 min';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}
