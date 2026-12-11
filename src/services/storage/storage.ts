import type { UserData } from '@/domain/backup';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  HistoryEntry,
} from '@/domain/models';

/** Everything one evolution writes (see domain/evolve). */
export interface EvolutionChange {
  event: EvolutionEvent;
  /** Collection rows to write (the previous species and the new one). */
  entries: readonly CollectionEntry[];
  /** The new companion state, when the companion evolved. */
  companion?: CompanionState;
}

/** The data changed under an evolution (a second tap, another tab): nothing was written. */
export class EvolutionConflict extends Error {
  override name = 'EvolutionConflict';
}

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
  /** Evolutions done by the user, in the order they were made. */
  getEvolutions(): Promise<EvolutionEvent[]>;
  /**
   * Writes an evolution all at once: the event, the collection rows and the companion.
   * Throws EvolutionConflict, writing nothing, if the Pokémon evolving is no longer
   * captured or the new species already is.
   */
  saveEvolution(change: EvolutionChange): Promise<void>;
  /** Swaps all stored data for `data` (restoring a backup). */
  replaceAll(data: UserData): Promise<void>;
  /** Deletes everything, user id included: the next draw starts a new sequence. */
  clearAll(): Promise<void>;
}

/** Throws EvolutionConflict unless `event` can still be applied to `collection`. */
export function checkEvolution(
  collection: Readonly<Record<number, CollectionEntry>>,
  event: EvolutionEvent,
): void {
  if (!collection[event.from]?.captured || collection[event.to]?.captured) {
    throw new EvolutionConflict('Essa evolução já não é possível. Abra a tela de novo.');
  }
}
