import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bagFrom } from '@/domain/bag';
import { itemUsers, type BagUser } from '@/domain/bagContents';
import { coinBalance } from '@/domain/coins';
import { evolutionContext } from '@/domain/companion';
import { SHOP_ITEMS, isStone, itemPrice } from '@/domain/shop';
import { getIndexEntry } from '@/domain/speciesIndex';
import {
  collectionKeys,
  useCollection,
  useEvolutions,
  useHistory,
  usePurchases,
} from '@/features/collection/queries';
import { useHour } from '@/features/evolution/queries';
import { getStorage } from '@/services/storage/idbStorage';
import { buyItem } from './shopService';

/** Coins to spend: earned from the history minus purchases. Undefined while loading. */
export function useCoins(): { balance?: number; isError: boolean } {
  const history = useHistory();
  const purchases = usePurchases();
  const balance = useMemo(
    () => (history.data && purchases.data ? coinBalance(history.data, purchases.data) : undefined),
    [history.data, purchases.data],
  );
  return { balance, isError: history.isError || purchases.isError };
}

/** One item on the shop shelf. */
export interface ShopRow {
  item: string;
  price: number;
  stone: boolean;
  /** How many are already in the bag. */
  held: number;
  /** Captured Pokémon that could evolve with it. */
  users: BagUser[];
}

/** The shop shelf, stones first, with who could use each item. Undefined while loading. */
export function useShop(): { rows?: ShopRow[]; isError: boolean } {
  const history = useHistory();
  const collection = useCollection();
  const evolutions = useEvolutions();
  const purchases = usePurchases();
  const hour = useHour();

  const rows = useMemo(() => {
    if (!history.data || !collection.data || !evolutions.data || !purchases.data) return undefined;
    const nobody = { pokemonId: 0, discoveredAt: '', captured: false, favorite: false };
    const ctx = evolutionContext(
      nobody,
      history.data,
      collection.data,
      getIndexEntry,
      hour,
      evolutions.data,
      purchases.data,
    );
    const users = itemUsers(ctx, collection.data);
    const bag = bagFrom(history.data, evolutions.data, purchases.data);
    return SHOP_ITEMS.map((item) => ({
      item,
      price: itemPrice(item)!,
      stone: isStone(item),
      held: bag[item] ?? 0,
      users: users.get(item) ?? [],
    }));
  }, [history.data, collection.data, evolutions.data, purchases.data, hour]);

  return {
    rows,
    isError: history.isError || collection.isError || evolutions.isError || purchases.isError,
  };
}

/** Buys one item; the bag and the coins follow from the new purchase. */
export function useBuyItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: string) => buyItem(getStorage(), item),
    onSettled: () => queryClient.invalidateQueries({ queryKey: collectionKeys.purchases }),
  });
}
