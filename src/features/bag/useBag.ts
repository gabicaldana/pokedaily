import { useMemo } from 'react';
import { bagEntries, type BagEntry } from '@/domain/bagContents';
import { evolutionContext } from '@/domain/companion';
import { getIndexEntry } from '@/domain/speciesIndex';
import {
  useCollection,
  useEvolutions,
  useHistory,
  useGifts,
  useMissions,
  usePurchases,
} from '@/features/collection/queries';
import { useHour } from '@/features/evolution/queries';

/** Stand-in entry: bond days and gender are taken from each Pokémon by bagEntries. */
const NOBODY = { pokemonId: 0, discoveredAt: '', captured: false, favorite: false };

/**
 * The bag item by item, with who can use each one. Undefined while loading; `isError`
 * when the saved data can't be read.
 */
export function useBag(): { entries?: BagEntry[]; isError: boolean } {
  const history = useHistory();
  const collection = useCollection();
  const evolutions = useEvolutions();
  const purchases = usePurchases();
  const missions = useMissions();
  const gifts = useGifts();
  const hour = useHour();

  const entries = useMemo(() => {
    if (
      !history.data ||
      !collection.data ||
      !evolutions.data ||
      !purchases.data ||
      !missions.data ||
      !gifts.data
    )
      return undefined;
    const ctx = evolutionContext(
      NOBODY,
      history.data,
      collection.data,
      getIndexEntry,
      hour,
      evolutions.data,
      purchases.data,
      missions.data,
      gifts.data,
    );
    return bagEntries(ctx, collection.data);
  }, [
    history.data,
    collection.data,
    evolutions.data,
    purchases.data,
    missions.data,
    gifts.data,
    hour,
  ]);

  return {
    entries,
    isError:
      history.isError ||
      collection.isError ||
      evolutions.isError ||
      purchases.isError ||
      missions.isError ||
      gifts.isError,
  };
}
