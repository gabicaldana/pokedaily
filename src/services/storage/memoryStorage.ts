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

/** In-memory AppStorage — used in tests and as a fallback when IndexedDB is unavailable. */
export function createMemoryStorage(
  userId = 'test-user',
  generateId: () => string = () => `${userId}-${Date.now().toString(36)}`,
): AppStorage {
  let id: string | null = userId;
  let history: HistoryEntry[] = [];
  let collection: Record<number, CollectionEntry> = {};
  let companion: CompanionState = NO_COMPANION;
  let evolutions: EvolutionEvent[] = [];
  let purchases: Purchase[] = [];
  let missions: Mission[] = [];
  let gifts: Gift[] = [];
  let push: PushDevice | null = null;
  let moderator: ModeratorKey | null = null;
  const sortedHistory = () => [...history].sort(compareEntriesDesc);
  return {
    getUserId: async () => (id ??= generateId()),
    getHistory: async () => sortedHistory(),
    saveHistoryEntry: async (entry) => {
      history = [...history.filter((e) => !sameEntry(e, entry)), entry];
    },
    addHistoryEntries: async (entries) => {
      const taken = new Set(history.map(entryKey));
      history = [...history, ...entries.filter((e) => !taken.has(entryKey(e)))];
    },
    saveExtraReveal: async (entry, discovered) => {
      checkExtraReveal(history, purchases, entry, missions, gifts);
      history = [...history, { ...entry }];
      if (discovered && !collection[discovered.pokemonId]) {
        collection = { ...collection, [discovered.pokemonId]: { ...discovered } };
      }
    },
    getCollection: async () => ({ ...collection }),
    saveCollectionEntry: async (entry) => {
      collection = { ...collection, [entry.pokemonId]: entry };
    },
    getCompanion: async () => ({ ...companion }),
    saveCompanion: async (state) => {
      companion = { ...state };
    },
    getEvolutions: async () => [...evolutions],
    saveEvolution: async (change) => {
      checkEvolution(collection, change.event);
      collection = { ...collection };
      for (const entry of change.entries) collection[entry.pokemonId] = entry;
      evolutions = [...evolutions, change.event];
      if (change.companion) companion = { ...change.companion };
    },
    getPurchases: async () => [...purchases],
    savePurchase: async (purchase) => {
      checkPurchase(history, purchases, purchase, missions, gifts);
      purchases = [...purchases, { ...purchase }];
    },
    getMissions: async () => missions.map((m) => ({ ...m })),
    startMission: async (mission, typesOf) => {
      checkMissionStart(missions, collection, companion, mission, typesOf);
      missions = [...missions, { ...mission }];
    },
    claimMission: async (claimed, friend) => {
      checkMissionClaim(missions, collection, claimed);
      missions = missions.map((m) => (sameMission(m, claimed) ? { ...claimed } : m));
      if (friend) collection = { ...collection, [friend.pokemonId]: { ...friend } };
    },
    getGifts: async () => gifts.map((g) => ({ ...g })),
    saveGift: async (gift, pokemon) => {
      checkGift(gifts, collection, gift);
      gifts = [...gifts, { ...gift }];
      if (pokemon) collection = { ...collection, [pokemon.pokemonId]: { ...pokemon } };
    },
    getModeratorKey: async () => (moderator ? { ...moderator } : null),
    saveModeratorKey: async (key) => {
      moderator = key ? { ...key } : null;
    },
    getPushDevice: async () => (push ? { ...push } : null),
    savePushDevice: async (device) => {
      push = device ? { ...device } : null;
    },
    replaceAll: async (data) => {
      id = data.userId;
      history = [...data.history];
      collection = { ...data.collection };
      companion = { ...data.companion };
      evolutions = [...data.evolutions];
      purchases = [...data.purchases];
      missions = [...data.missions];
      gifts = [...data.gifts];
    },
    clearAll: async () => {
      id = null;
      history = [];
      collection = {};
      companion = NO_COMPANION;
      evolutions = [];
      purchases = [];
      missions = [];
      gifts = [];
      push = null;
      moderator = null;
    },
  };
}
