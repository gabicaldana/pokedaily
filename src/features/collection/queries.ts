import { useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { discoveredEntries } from '@/domain/collection';
import { awayIds } from '@/domain/missions';
import type { CollectionEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { fillMissedDays } from '@/features/daily/dailyService';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { getTodayKey } from '@/lib/date';
import { getStorage } from '@/services/storage/idbStorage';
import { releaseCompanion } from '@/features/companion/companionService';
import { backfillTraits, capturePokemon } from './captureService';

export const collectionKeys = {
  history: ['history'] as const,
  collection: ['collection'] as const,
  evolutions: ['evolutions'] as const,
  purchases: ['purchases'] as const,
  missions: ['missions'] as const,
  gifts: ['gifts'] as const,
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

async function readCollection() {
  const storage = getStorage();
  try {
    // Captures from before genders and natures existed get theirs (once: then nothing is
    // missing).
    await backfillTraits(storage);
  } catch {
    // Not worth hiding the Pokédex over: it is tried again on the next read.
  }
  return storage.getCollection();
}

export function useCollection() {
  return useQuery({
    queryKey: collectionKeys.collection,
    queryFn: readCollection,
    staleTime: Infinity,
  });
}

/** Evolutions done by the user, in the order they were made. */
export function useEvolutions() {
  return useQuery({
    queryKey: collectionKeys.evolutions,
    queryFn: () => getStorage().getEvolutions(),
    staleTime: Infinity,
  });
}

/** Shop purchases, in the order they were made (the bag and the coins depend on them). */
export function usePurchases() {
  return useQuery({
    queryKey: collectionKeys.purchases,
    queryFn: () => getStorage().getPurchases(),
    staleTime: Infinity,
  });
}

/** Missions sent, in the order they were sent (the coins and the bag depend on them). */
export function useMissions() {
  return useQuery({
    queryKey: collectionKeys.missions,
    queryFn: () => getStorage().getMissions(),
    staleTime: Infinity,
  });
}

/** Gift codes received, in the order they were received (coins, bag and draw use them). */
export function useGifts() {
  return useQuery({
    queryKey: collectionKeys.gifts,
    queryFn: () => getStorage().getGifts(),
    staleTime: Infinity,
  });
}

/** Discovered Pokémon (revealed ones only), or undefined while loading. */
export function useDiscovered() {
  const history = useHistory();
  const collection = useCollection();
  const evolutions = useEvolutions();
  const data = useMemo(
    () =>
      history.data && collection.data && evolutions.data
        ? discoveredEntries(history.data, collection.data, evolutions.data)
        : undefined,
    [history.data, collection.data, evolutions.data],
  );
  return { data, isError: history.isError || collection.isError || evolutions.isError };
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

/**
 * Toggles captured/favorite with an optimistic update (IndexedDB writes are near-instant).
 * Releasing the companion ends the bond.
 */
export function useUpdateCollectionEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ entry, flags }: { entry: CollectionEntry; flags: Flags }) => {
      const updated = { ...entry, ...flags };
      if (
        flags.captured === false &&
        awayIds(await getStorage().getMissions()).has(entry.pokemonId)
      ) {
        throw new Error(`release: ${entry.pokemonId} is away on a mission`);
      }
      await getStorage().saveCollectionEntry(updated);
      if (flags.captured === false) await releaseCompanion(getStorage(), entry.pokemonId);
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
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.collection }),
        queryClient.invalidateQueries({ queryKey: ['companion'] }),
      ]),
  });
}
