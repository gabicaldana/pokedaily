import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { discoveredEntries } from '@/domain/collection';
import type { CollectionEntry } from '@/domain/models';
import { getStorage } from '@/services/storage/idbStorage';

export const collectionKeys = {
  history: ['history'] as const,
  collection: ['collection'] as const,
};

export function useHistory() {
  return useQuery({
    queryKey: collectionKeys.history,
    queryFn: () => getStorage().getHistory(),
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
