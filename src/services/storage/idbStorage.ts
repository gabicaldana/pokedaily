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
import { entryKey, sameEntry } from '@/domain/extraDraws';
import { sameMission } from '@/domain/missions';
import { compareEntriesDesc } from '@/domain/history';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  Gift,
  HistoryEntry,
  Mission,
  Purchase,
} from '@/domain/models';
import { createMemoryStorage } from './memoryStorage';
import {
  checkEvolution,
  checkExtraReveal,
  checkGift,
  checkMissionClaim,
  checkMissionStart,
  checkPurchase,
  type AppStorage,
  type ModeratorKey,
  type PushDevice,
} from './storage';

const KEYS = {
  userId: 'userId',
  history: 'history',
  collection: 'collection',
  companion: 'companion',
  evolutions: 'evolutions',
  purchases: 'purchases',
  missions: 'missions',
  gifts: 'gifts',
  push: 'push',
  moderator: 'moderator',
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
      return [...history].sort(compareEntriesDesc);
    },

    async saveHistoryEntry(entry) {
      await update<HistoryEntry[]>(
        KEYS.history,
        (current = []) => [...current.filter((e) => !sameEntry(e, entry)), entry],
        store,
      );
    },

    async addHistoryEntries(entries) {
      if (entries.length === 0) return;
      await update<HistoryEntry[]>(
        KEYS.history,
        (current = []) => {
          const taken = new Set(current.map(entryKey));
          return [...current, ...entries.filter((e) => !taken.has(entryKey(e)))];
        },
        store,
      );
    },

    async saveExtraReveal(entry, discovered) {
      // Like savePurchase: the order and the coins are checked and the entry written in
      // one readwrite transaction, so two quick taps can't buy the same extra twice.
      await store('readwrite', (kv) => {
        const historyReq = kv.get(KEYS.history) as IDBRequest<HistoryEntry[] | undefined>;
        const purchasesReq = kv.get(KEYS.purchases) as IDBRequest<Purchase[] | undefined>;
        const missionsReq = kv.get(KEYS.missions) as IDBRequest<Mission[] | undefined>;
        const giftsReq = kv.get(KEYS.gifts) as IDBRequest<Gift[] | undefined>;
        const collectionReq = kv.get(KEYS.collection) as IDBRequest<
          Record<number, CollectionEntry> | undefined
        >;
        return new Promise<void>((resolve, reject) => {
          collectionReq.onsuccess = () => {
            try {
              const history = historyReq.result ?? [];
              checkExtraReveal(
                history,
                purchasesReq.result ?? [],
                entry,
                missionsReq.result ?? [],
                giftsReq.result ?? [],
              );
              kv.put([...history, entry], KEYS.history);
              const collection = collectionReq.result ?? {};
              if (discovered && !collection[discovered.pokemonId]) {
                kv.put({ ...collection, [discovered.pokemonId]: discovered }, KEYS.collection);
              }
              resolve(promisifyRequest(kv.transaction));
            } catch (err) {
              kv.transaction.abort();
              reject(err);
            }
          };
          collectionReq.onerror = () => reject(collectionReq.error);
        });
      });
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
        const missionsReq = kv.get(KEYS.missions) as IDBRequest<Mission[] | undefined>;
        const giftsReq = kv.get(KEYS.gifts) as IDBRequest<Gift[] | undefined>;
        const purchasesReq = kv.get(KEYS.purchases) as IDBRequest<Purchase[] | undefined>;
        return new Promise<void>((resolve, reject) => {
          purchasesReq.onsuccess = () => {
            try {
              const purchases = purchasesReq.result ?? [];
              checkPurchase(
                historyReq.result ?? [],
                purchases,
                purchase,
                missionsReq.result ?? [],
                giftsReq.result ?? [],
              );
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

    async getMissions() {
      return (await get<Mission[]>(KEYS.missions, store)) ?? [];
    },

    async startMission(mission, typesOf) {
      // Checked and written in one readwrite transaction, like a purchase: two quick taps
      // (or two tabs) can't send two missions at once.
      await store('readwrite', (kv) => {
        const collectionReq = kv.get(KEYS.collection) as IDBRequest<
          Record<number, CollectionEntry> | undefined
        >;
        const companionReq = kv.get(KEYS.companion) as IDBRequest<CompanionState | undefined>;
        const missionsReq = kv.get(KEYS.missions) as IDBRequest<Mission[] | undefined>;
        return new Promise<void>((resolve, reject) => {
          missionsReq.onsuccess = () => {
            try {
              const missions = missionsReq.result ?? [];
              checkMissionStart(
                missions,
                collectionReq.result ?? {},
                companionReq.result ?? NO_COMPANION,
                mission,
                typesOf,
              );
              kv.put([...missions, mission], KEYS.missions);
              resolve(promisifyRequest(kv.transaction));
            } catch (err) {
              kv.transaction.abort();
              reject(err);
            }
          };
          missionsReq.onerror = () => reject(missionsReq.error);
        });
      });
    },

    async claimMission(claimed, friend) {
      await store('readwrite', (kv) => {
        const collectionReq = kv.get(KEYS.collection) as IDBRequest<
          Record<number, CollectionEntry> | undefined
        >;
        const missionsReq = kv.get(KEYS.missions) as IDBRequest<Mission[] | undefined>;
        return new Promise<void>((resolve, reject) => {
          missionsReq.onsuccess = () => {
            try {
              const missions = missionsReq.result ?? [];
              const collection = collectionReq.result ?? {};
              checkMissionClaim(missions, collection, claimed);
              kv.put(
                missions.map((m) => (sameMission(m, claimed) ? claimed : m)),
                KEYS.missions,
              );
              if (friend) kv.put({ ...collection, [friend.pokemonId]: friend }, KEYS.collection);
              resolve(promisifyRequest(kv.transaction));
            } catch (err) {
              kv.transaction.abort();
              reject(err);
            }
          };
          missionsReq.onerror = () => reject(missionsReq.error);
        });
      });
    },

    async getGifts() {
      return (await get<Gift[]>(KEYS.gifts, store)) ?? [];
    },

    async saveGift(gift, pokemon) {
      // Checked and written in one readwrite transaction: two quick taps (or two tabs)
      // can't receive the same code twice.
      await store('readwrite', (kv) => {
        const collectionReq = kv.get(KEYS.collection) as IDBRequest<
          Record<number, CollectionEntry> | undefined
        >;
        const giftsReq = kv.get(KEYS.gifts) as IDBRequest<Gift[] | undefined>;
        return new Promise<void>((resolve, reject) => {
          giftsReq.onsuccess = () => {
            try {
              const gifts = giftsReq.result ?? [];
              const collection = collectionReq.result ?? {};
              checkGift(gifts, collection, gift);
              kv.put([...gifts, gift], KEYS.gifts);
              if (pokemon) kv.put({ ...collection, [pokemon.pokemonId]: pokemon }, KEYS.collection);
              resolve(promisifyRequest(kv.transaction));
            } catch (err) {
              kv.transaction.abort();
              reject(err);
            }
          };
          giftsReq.onerror = () => reject(giftsReq.error);
        });
      });
    },

    async getModeratorKey() {
      return (await get<ModeratorKey>(KEYS.moderator, store)) ?? null;
    },

    async saveModeratorKey(key) {
      if (key) await set(KEYS.moderator, key, store);
      else await del(KEYS.moderator, store);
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
          [KEYS.missions, data.missions],
          [KEYS.gifts, data.gifts],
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
