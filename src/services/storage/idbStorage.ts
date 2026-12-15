import {
  clear,
  createStore,
  get,
  promisifyRequest,
  set,
  setMany,
  del,
  update,
  type UseStore,
} from 'idb-keyval';
import { NO_COMPANION } from '@/domain/companion';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  HistoryEntry,
  Purchase,
} from '@/domain/models';
import { createMemoryStorage } from './memoryStorage';
import { checkEvolution, checkPurchase, type AppStorage, type PushDevice } from './storage';

const KEYS = {
  userId: 'userId',
  history: 'history',
  collection: 'collection',
  companion: 'companion',
  evolutions: 'evolutions',
  purchases: 'purchases',
  push: 'push',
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

    async getEvolutions() {
      return (await get<EvolutionEvent[]>(KEYS.evolutions, store)) ?? [];
    },

    async saveEvolution(change) {
      // Read, check and write in one readwrite transaction: a second tap or another tab
      // either sees the whole evolution or none of it.
      await store('readwrite', (kv) => {
        const collectionReq = kv.get(KEYS.collection) as IDBRequest<
          Record<number, CollectionEntry> | undefined
        >;
        const evolutionsReq = kv.get(KEYS.evolutions) as IDBRequest<EvolutionEvent[] | undefined>;
        return new Promise<void>((resolve, reject) => {
          // Requests run in order: when the second one is done, so is the first.
          evolutionsReq.onsuccess = () => {
            try {
              const collection = { ...(collectionReq.result ?? {}) };
              checkEvolution(collection, change.event);
              for (const entry of change.entries) collection[entry.pokemonId] = entry;
              kv.put(collection, KEYS.collection);
              kv.put([...(evolutionsReq.result ?? []), change.event], KEYS.evolutions);
              if (change.companion) kv.put(change.companion, KEYS.companion);
              resolve(promisifyRequest(kv.transaction));
            } catch (err) {
              kv.transaction.abort();
              reject(err);
            }
          };
          evolutionsReq.onerror = () => reject(evolutionsReq.error);
        });
      });
    },

    async getPurchases() {
      return (await get<Purchase[]>(KEYS.purchases, store)) ?? [];
    },

    async savePurchase(purchase) {
      // Same idea as saveEvolution: the balance is checked and the purchase written in one
      // readwrite transaction, so two quick taps can't spend the same coins twice.
      await store('readwrite', (kv) => {
        const historyReq = kv.get(KEYS.history) as IDBRequest<HistoryEntry[] | undefined>;
        const purchasesReq = kv.get(KEYS.purchases) as IDBRequest<Purchase[] | undefined>;
        return new Promise<void>((resolve, reject) => {
          purchasesReq.onsuccess = () => {
            try {
              const purchases = purchasesReq.result ?? [];
              checkPurchase(historyReq.result ?? [], purchases, purchase);
              kv.put([...purchases, purchase], KEYS.purchases);
              resolve(promisifyRequest(kv.transaction));
            } catch (err) {
              kv.transaction.abort();
              reject(err);
            }
          };
          purchasesReq.onerror = () => reject(purchasesReq.error);
        });
      });
    },

    async getPushDevice() {
      return (await get<PushDevice>(KEYS.push, store)) ?? null;
    },

    async savePushDevice(device) {
      if (device) await set(KEYS.push, device, store);
      else await del(KEYS.push, store);
    },

    async replaceAll(data) {
      // One transaction: either the whole backup lands or nothing changes.
      await setMany(
        [
          [KEYS.userId, data.userId],
          [KEYS.history, data.history],
          [KEYS.collection, data.collection],
          [KEYS.companion, data.companion],
          [KEYS.evolutions, data.evolutions],
          [KEYS.purchases, data.purchases],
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
