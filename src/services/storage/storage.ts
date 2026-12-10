import type { UserData } from '@/domain/backup';
import type { CollectionEntry, CompanionState, HistoryEntry } from '@/domain/models';

/**
 * Persistence boundary for user data. The app only talks to this interface, so a
 * Supabase-backed implementation can replace (or sync with) IndexedDB later.
 */
export interface AppStorage {
  getUserId(): Promise<string>;
  getHistory(): Promise<HistoryEntry[]>;
  saveHistoryEntry(entry: HistoryEntry): Promise<void>;
  /** Adds draws in one write, skipping days that already have one (never overwrites). */
  addHistoryEntries(entries: readonly HistoryEntry[]): Promise<void>;
  getCollection(): Promise<Record<number, CollectionEntry>>;
  saveCollectionEntry(entry: CollectionEntry): Promise<void>;
  getCompanion(): Promise<CompanionState>;
  saveCompanion(state: CompanionState): Promise<void>;
  /** Swaps all stored data for `data` (restoring a backup). */
  replaceAll(data: UserData): Promise<void>;
  /** Deletes everything, user id included: the next draw starts a new sequence. */
  clearAll(): Promise<void>;
}
