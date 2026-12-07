import type { CollectionEntry, HistoryEntry } from '@/domain/models';
import type { AppStorage } from './storage';

/** In-memory AppStorage — used in tests and as a fallback when IndexedDB is unavailable. */
export function createMemoryStorage(
  userId = 'test-user',
  generateId: () => string = () => `${userId}-${Date.now().toString(36)}`,
): AppStorage {
  let id: string | null = userId;
  let history: HistoryEntry[] = [];
  let collection: Record<number, CollectionEntry> = {};
  const sortedHistory = () => [...history].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return {
    getUserId: async () => (id ??= generateId()),
    getHistory: async () => sortedHistory(),
    saveHistoryEntry: async (entry) => {
      history = [...history.filter((e) => e.dateKey !== entry.dateKey), entry];
    },
    addHistoryEntries: async (entries) => {
      const taken = new Set(history.map((e) => e.dateKey));
      history = [...history, ...entries.filter((e) => !taken.has(e.dateKey))];
    },
    getCollection: async () => ({ ...collection }),
    saveCollectionEntry: async (entry) => {
      collection = { ...collection, [entry.pokemonId]: entry };
    },
    replaceAll: async (data) => {
      id = data.userId;
      history = [...data.history];
      collection = { ...data.collection };
    },
    clearAll: async () => {
      id = null;
      history = [];
      collection = {};
    },
  };
}
