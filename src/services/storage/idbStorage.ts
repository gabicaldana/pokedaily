import { clear, createStore, get, set, setMany, update, type UseStore } from 'idb-keyval';
import { NO_COMPANION } from '@/domain/companion';
import type { CollectionEntry, CompanionState, HistoryEntry } from '@/domain/models';
import { createMemoryStorage } from './memoryStorage';
import type { AppStorage } from './storage';

const KEYS = {
  userId: 'userId',
  history: 'history',
  collection: 'collection',
  companion: 'companion',
} as const;

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for non-secure contexts (e.g. testing over LAN http).
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function createIdbStorage(store: UseStore = createStore('pokedaily', 'kv')): AppStorage {
  const storage: AppStorage = {
    async getUserId() {
      const existing = await get<string>(KEYS.userId, store);
      if (existing) return existing;
      // update() is atomic within IndexedDB, so concurrent tabs agree on one id.
      let result = '';
      await update<string>(
        KEYS.userId,
        (current) => {
          result = current ?? generateId();
          return result;
        },
        store,
      );
      return result;
    },

    async getHistory() {
      const history = (await get<HistoryEntry[]>(KEYS.history, store)) ?? [];
      return [...history].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    },

    async saveHistoryEntry(entry) {
      await update<HistoryEntry[]>(
        KEYS.history,
        (current = []) => [...current.filter((e) => e.dateKey !== entry.dateKey), entry],
        store,
      );
    },

    async addHistoryEntries(entries) {
      if (entries.length === 0) return;
      await update<HistoryEntry[]>(
        KEYS.history,
        (current = []) => {
          const taken = new Set(current.map((e) => e.dateKey));
          return [...current, ...entries.filter((e) => !taken.has(e.dateKey))];
        },
        store,
      );
    },

    async getCollection() {
      return (await get<Record<number, CollectionEntry>>(KEYS.collection, store)) ?? {};
    },

    async saveCollectionEntry(entry) {
      await update<Record<number, CollectionEntry>>(
        KEYS.collection,
        (current = {}) => ({ ...current, [entry.pokemonId]: entry }),
        store,
      );
    },

    async getCompanion() {
      return (await get<CompanionState>(KEYS.companion, store)) ?? NO_COMPANION;
    },

    async saveCompanion(state) {
      await set(KEYS.companion, state, store);
    },

    async replaceAll(data) {
      // One transaction: either the whole backup lands or nothing changes.
      await setMany(
        [
          [KEYS.userId, data.userId],
          [KEYS.history, data.history],
          [KEYS.collection, data.collection],
          [KEYS.companion, data.companion],
        ],
        store,
      );
    },

    async clearAll() {
      await clear(store);
    },
  };
  return storage;
}

let defaultStorage: AppStorage | null = null;

/** Lazily created app-wide storage (opening IndexedDB only on first use). */
export function getStorage(): AppStorage {
  defaultStorage ??=
    typeof indexedDB === 'undefined'
      ? createMemoryStorage(generateId(), generateId)
      : createIdbStorage();
  return defaultStorage;
}
