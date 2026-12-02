import type { CollectionEntry, HistoryEntry } from '@/domain/models';

/**
 * Persistence boundary for user data. The app only talks to this interface, so a
 * Supabase-backed implementation can replace (or sync with) IndexedDB later.
 */
export interface AppStorage {
  getUserId(): Promise<string>;
  getHistory(): Promise<HistoryEntry[]>;
  saveHistoryEntry(entry: HistoryEntry): Promise<void>;
  getCollection(): Promise<Record<number, CollectionEntry>>;
  saveCollectionEntry(entry: CollectionEntry): Promise<void>;
}
