import { useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { discoveredEntries } from '@/domain/collection';
import type { CollectionEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { fillMissedDays } from '@/features/daily/dailyService';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { getTodayKey } from '@/lib/date';
import { getStorage } from '@/services/storage/idbStorage';
import { capturePokemon } from './captureService';

export const collectionKeys = {
  history: ['history'] as const,
  collection: ['collection'] as const,
};

async function readHistory() {
  const storage = getStorage();
  try {
    // Days the app wasn't opened get their (hidden) draw, so they show up as "???".
    await fillMissedDays(storage, getTodayKey(), speciesIndex);
  } catch {
    // Not worth hiding the history over: the gaps get filled on a later read.
  }
  return storage.getHistory();
}

export function useHistory() {
  const queryClient = useQueryClient();
  // Past midnight, yesterday may have become a missed day: read (and fill) again.
  const todayKey = useTodayKey();
  const lastKey = useRef(todayKey);
  useEffect(() => {
    if (lastKey.current === todayKey) return;
    lastKey.current = todayKey;
    void queryClient.invalidateQueries({ queryKey: collectionKeys.history });
  }, [todayKey, queryClient]);

  return useQuery({
    queryKey: collectionKeys.history,
    queryFn: readHistory,
    staleTime: Infinity,
  });
}

export function useCollection() {
  return useQuery({
    queryKey: collectionKeys.collection,
    queryFn: () => getStorage().getCollection(),
    staleTime: Infinity,
  });
}

/** Discovered Pokémon (revealed ones only), or undefined while loading. */
export function useDiscovered() {
  const history = useHistory();
  const collection = useCollection();
  const data = useMemo(
    () =>
      history.data && collection.data
        ? discoveredEntries(history.data, collection.data)
        : undefined,
    [history.data, collection.data],
  );
  return { data, isError: history.isError || collection.isError };
}

/**
 * Captures a discovered Pokémon (gender, plus maybe an item: see captureService). Marked
 * captured right away; the result tells the screen what came with it.
 */
export function useCapture() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: CollectionEntry) => capturePokemon(getStorage(), entry.pokemonId),
    onMutate: async (entry) => {
      await queryClient.cancelQueries({ queryKey: collectionKeys.collection });
      queryClient.setQueryData<Record<number, CollectionEntry>>(
        collectionKeys.collection,
        (current = {}) => ({ ...current, [entry.pokemonId]: { ...entry, captured: true } }),
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.collection }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.history }),
      ]),
  });
}

type Flags = Partial<Pick<CollectionEntry, 'captured' | 'favorite'>>;

/** Toggles captured/favorite with an optimistic update (IndexedDB writes are near-instant). */
export function useUpdateCollectionEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ entry, flags }: { entry: CollectionEntry; flags: Flags }) => {
      const updated = { ...entry, ...flags };
      await getStorage().saveCollectionEntry(updated);
      return updated;
    },
    onMutate: async ({ entry, flags }) => {
      await queryClient.cancelQueries({ queryKey: collectionKeys.collection });
      const previous = queryClient.getQueryData<Record<number, CollectionEntry>>(
        collectionKeys.collection,
      );
      queryClient.setQueryData<Record<number, CollectionEntry>>(
        collectionKeys.collection,
        (current = {}) => ({ ...current, [entry.pokemonId]: { ...entry, ...flags } }),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(collectionKeys.collection, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: collectionKeys.collection }),
  });
}
