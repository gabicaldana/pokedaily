import type { UserData } from '@/domain/backup';
import { coinBalance } from '@/domain/coins';
import { extraBlock, nextExtra } from '@/domain/extraDraws';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  HistoryEntry,
  Purchase,
} from '@/domain/models';

/** Everything one evolution writes (see domain/evolve). */
export interface EvolutionChange {
  event: EvolutionEvent;
  /** Collection rows to write (the previous species and the new one). */
  entries: readonly CollectionEntry[];
  /** The new companion state, when the companion evolved. */
  companion?: CompanionState;
}

/**
 * This device's push registration (Stage 10.2). Kept apart from the user's data: it is
 * not in the backup and a restore keeps it, but "Apagar tudo" deletes it.
 */
export interface PushDevice {
  /** Row id on the server (UUID). */
  id: string;
  /** Random secret that proves the row is ours; the server keeps only its hash. */
  secret: string;
  notifyMidnight: boolean;
  notifyMorning: boolean;
}

/** Not enough coins for this purchase (a second tap, another tab): nothing was written. */
export class PurchaseConflict extends Error {
  override name = 'PurchaseConflict';
}

/** Throws PurchaseConflict unless the balance still pays for `purchase`. */
export function checkPurchase(
  history: readonly HistoryEntry[],
  purchases: readonly Purchase[],
  purchase: Purchase,
): void {
  if (coinBalance(history, purchases) < purchase.price) {
    throw new PurchaseConflict('Moedas insuficientes para esta compra.');
  }
}

/**
 * The extra reveal no longer fits what is stored (a second tap, another tab, not enough
 * coins): nothing was written.
 */
export class ExtraRevealConflict extends Error {
  override name = 'ExtraRevealConflict';
}

/** Throws ExtraRevealConflict unless `entry` is the next extra of its day, and paid for. */
export function checkExtraReveal(
  history: readonly HistoryEntry[],
  purchases: readonly Purchase[],
  entry: HistoryEntry,
): void {
  const next = nextExtra(history, entry.dateKey);
  const block = extraBlock(history, entry.dateKey, coinBalance(history, purchases));
  if (block === 'coins') {
    throw new ExtraRevealConflict('Moedas insuficientes para este encontro.');
  }
  if (block !== null || entry.extra !== next.n || entry.price !== next.price) {
    throw new ExtraRevealConflict('Este encontro já não é possível. Abra a tela de novo.');
  }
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
  /** Newest day first; within a day, the newest extra first and the day's own draw last. */
  getHistory(): Promise<HistoryEntry[]>;
  /** Saves an entry, replacing the one with the same day and extra (domain/extraDraws). */
  saveHistoryEntry(entry: HistoryEntry): Promise<void>;
  /** Adds draws in one write, skipping entries that already exist (never overwrites). */
  addHistoryEntries(entries: readonly HistoryEntry[]): Promise<void>;
  /**
   * Records an extra reveal (and its Pokédex row, when new), checking its order and the
   * coins against what is stored in the same write. Throws ExtraRevealConflict, writing
   * nothing, when it no longer fits.
   */
  saveExtraReveal(entry: HistoryEntry, discovered?: CollectionEntry): Promise<void>;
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
  /** Shop purchases, in the order they were made. */
  getPurchases(): Promise<Purchase[]>;
  /**
   * Records a purchase, checking the balance against what is stored in the same write.
   * Throws PurchaseConflict, writing nothing, if the coins no longer pay for it.
   */
  savePurchase(purchase: Purchase): Promise<void>;
  getPushDevice(): Promise<PushDevice | null>;
  /** Saves the push registration, or deletes it with null. */
  savePushDevice(device: PushDevice | null): Promise<void>;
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
