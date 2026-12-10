import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { activeCompanion } from '@/domain/companion';
import type { CollectionEntry } from '@/domain/models';
import { getTodayKey } from '@/lib/date';
import { getStorage } from '@/services/storage/idbStorage';
import { useCollection } from '@/features/collection/queries';
import { chooseCompanion } from './companionService';

export const companionKey = ['companion'] as const;

export function useCompanionState() {
  return useQuery({
    queryKey: companionKey,
    queryFn: () => getStorage().getCompanion(),
    staleTime: Infinity,
  });
}

export interface CompanionView {
  /** The companion's row, if there is one (and it is still captured). */
  entry: CollectionEntry | undefined;
  /** Last day that gave a bond day, to anyone. */
  lastBondDay: string | null;
  /** Every captured Pokémon, by number: who can be chosen. */
  captured: CollectionEntry[];
}

/** The companion and the captured Pokémon it can be swapped for; undefined while loading. */
export function useCompanion(): CompanionView | undefined {
  const state = useCompanionState().data;
  const collection = useCollection().data;
  return useMemo(() => {
    if (!state || !collection) return undefined;
    return {
      entry: activeCompanion(state, collection),
      lastBondDay: state.lastBondDay,
      captured: Object.values(collection)
        .filter((c) => c.captured)
        .sort((a, b) => a.pokemonId - b.pokemonId),
    };
  }, [state, collection]);
}

/** Chooses the companion (null: none). Today's bond day may come with it. */
export function useChooseCompanion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pokemonId: number | null) =>
      chooseCompanion(getStorage(), pokemonId, getTodayKey()),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: companionKey }),
        queryClient.invalidateQueries({ queryKey: ['collection'] }),
      ]),
  });
}
