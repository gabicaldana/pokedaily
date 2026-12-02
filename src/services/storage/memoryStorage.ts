import type { CollectionEntry, HistoryEntry } from '@/domain/models';
import type { AppStorage } from './storage';

/** In-memory AppStorage — used in tests and as a fallback when IndexedDB is unavailable. */
export function createMemoryStorage(userId = 'test-user'): AppStorage {
  let history: HistoryEntry[] = [];
  let collection: Record<number, CollectionEntry> = {};
  return {
    getUserId: async () => userId,
    getHistory: async () => [...history].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    saveHistoryEntry: async (entry) => {
      history = [...history.filter((e) => e.dateKey !== entry.dateKey), entry];
    },
    getCollection: async () => ({ ...collection }),
    saveCollectionEntry: async (entry) => {
      collection = { ...collection, [entry.pokemonId]: entry };
    },
  };
}
