import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bagFrom } from '@/domain/bag';
import { itemUsers, type BagUser } from '@/domain/bagContents';
import { coinBalance } from '@/domain/coins';
import { evolutionContext } from '@/domain/companion';
import { itemCategory, type ItemCategory } from '@/domain/itemCatalog';
import { SHOP_ITEMS, itemPrice } from '@/domain/shop';
import { getIndexEntry } from '@/domain/speciesIndex';
import {
  collectionKeys,
  useCollection,
  useEvolutions,
  useGifts,
  useHistory,
  useMissions,
  usePurchases,
} from '@/features/collection/queries';
import { useHour } from '@/features/evolution/queries';
import { getStorage } from '@/services/storage/idbStorage';
import { buyItem } from './shopService';

/** Coins to spend: earned from the history and missions minus what was spent. Undefined while loading. */
export function useCoins(): { balance?: number; isError: boolean } {
  const history = useHistory();
  const purchases = usePurchases();
  const missions = useMissions();
  const gifts = useGifts();
  const balance = useMemo(
    () =>
      history.data && purchases.data && missions.data && gifts.data
        ? coinBalance(history.data, purchases.data, missions.data, gifts.data)
        : undefined,
    [history.data, purchases.data, missions.data, gifts.data],
  );
  return {
    balance,
    isError: history.isError || purchases.isError || missions.isError || gifts.isError,
  };
}

/** One item on the shop shelf. */
export interface ShopRow {
  item: string;
  price: number;
  category: ItemCategory;
  /** How many are already in the bag. */
  held: number;
  /** Captured Pokémon that could evolve with it. */
  users: BagUser[];
}

/** What the shop and the item page derive from the saved data. Undefined while loading. */
function useItemState() {
  const history = useHistory();
  const collection = useCollection();
  const evolutions = useEvolutions();
  const purchases = usePurchases();
  const missions = useMissions();
  const gifts = useGifts();
  const hour = useHour();

  const state = useMemo(() => {
    if (
      !history.data ||
      !collection.data ||
      !evolutions.data ||
      !purchases.data ||
      !missions.data ||
      !gifts.data
    )
      return undefined;
    const nobody = { pokemonId: 0, discoveredAt: '', captured: false, favorite: false };
    const ctx = evolutionContext(
      nobody,
      history.data,
      collection.data,
      getIndexEntry,
      hour,
      evolutions.data,
      purchases.data,
      missions.data,
      gifts.data,
    );
    return {
      users: itemUsers(ctx, collection.data),
      bag: bagFrom(history.data, evolutions.data, purchases.data, missions.data, gifts.data),
      collection: collection.data,
    };
  }, [
    history.data,
    collection.data,
    evolutions.data,
    purchases.data,
    missions.data,
    gifts.data,
    hour,
  ]);

  const isError =
    history.isError ||
    collection.isError ||
    evolutions.isError ||
    purchases.isError ||
    missions.isError ||
    gifts.isError;
  return { state, isError };
}

/** The shop shelf, stones first, with who could use each item. Undefined while loading. */
export function useShop(): { rows?: ShopRow[]; isError: boolean } {
  const { state, isError } = useItemState();
  const rows = useMemo(
    () =>
      state &&
      SHOP_ITEMS.map((item) => ({
        item,
        price: itemPrice(item)!,
        category: itemCategory(item) ?? 'held',
        held: state.bag[item] ?? 0,
        users: state.users.get(item) ?? [],
      })),
    [state],
  );
  return { rows, isError };
}

/** One item for its page: how many you hold and who could use it now. */
export function useItemDetail(item: string) {
  const { state, isError } = useItemState();
  return {
    held: state ? (state.bag[item] ?? 0) : undefined,
    users: state?.users.get(item) ?? [],
    collection: state?.collection,
    isError,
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
