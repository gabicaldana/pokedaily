import type { UserData } from '@/domain/backup';
import { coinBalance } from '@/domain/coins';
import { extraBlock, nextExtra } from '@/domain/extraDraws';
import {
  NIGHT_SLOT,
  isBack,
  isNightPlace,
  memberBlock,
  missionBlock,
  missionPlace,
  nextDaySlot,
  nightBlock,
  nightKeyAt,
  sameMission,
} from '@/domain/missions';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  HistoryEntry,
  Mission,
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
  /** When a mission comes back (Stage 11.6). Absent on devices from before: on. */
  notifyMission?: boolean;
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
  missions: readonly Mission[] = [],
): void {
  if (coinBalance(history, purchases, missions) < purchase.price) {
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
  missions: readonly Mission[] = [],
): void {
  const next = nextExtra(history, entry.dateKey);
  const block = extraBlock(history, entry.dateKey, coinBalance(history, purchases, missions));
  if (block === 'coins') {
    throw new ExtraRevealConflict('Moedas insuficientes para este encontro.');
  }
  if (block !== null || entry.extra !== next.n || entry.price !== next.price) {
    throw new ExtraRevealConflict('Este encontro já não é possível. Abra a tela de novo.');
  }
}

/**
 * The mission no longer fits what is stored (a second tap, another tab, the Pokémon left
 * or became the companion): nothing was written.
 */
export class MissionConflict extends Error {
  override name = 'MissionConflict';
}

/** Throws MissionConflict unless `mission` can be sent now. */
export function checkMissionStart(
  missions: readonly Mission[],
  collection: Readonly<Record<number, CollectionEntry>>,
  companion: CompanionState,
  mission: Mission,
  typesOf: (pokemonId: number) => readonly string[],
): void {
  const place = missionPlace(mission.place);
  const night = !!place && isNightPlace(place);
  if (night && nightBlock(missions, mission.dateKey) === 'done') {
    throw new MissionConflict('Esta noite já teve uma missão. Amanhã à noite tem mais.');
  }
  const member =
    place &&
    memberBlock(
      place,
      mission.pokemonId,
      typesOf(mission.pokemonId),
      collection,
      companion.pokemonId,
      missions,
      mission.dateKey,
    );
  if (member === 'tired') {
    throw new MissionConflict('Esse Pokémon já foi em missão hoje. Amanhã vai estar melhor.');
  }
  const fits = night
    ? nightBlock(missions, mission.dateKey) === null &&
      mission.slot === NIGHT_SLOT &&
      nightKeyAt(new Date(mission.startedAt)) === mission.dateKey
    : missionBlock(missions) === null && mission.slot === nextDaySlot(missions, mission.dateKey);
  if (!place || !fits || member) {
    throw new MissionConflict('Essa missão já não é possível. Abra a tela de novo.');
  }
}

/** Throws MissionConflict unless `claimed` is a mission that is back and not opened yet. */
export function checkMissionClaim(
  missions: readonly Mission[],
  collection: Readonly<Record<number, CollectionEntry>>,
  claimed: Mission,
): void {
  const stored = missions.find((m) => sameMission(m, claimed));
  const friend = claimed.reward?.friend;
  if (
    !stored ||
    stored.claimedAt !== undefined ||
    !claimed.claimedAt ||
    !claimed.reward ||
    !isBack(stored, new Date(claimed.claimedAt)) ||
    (friend && collection[friend])
  ) {
    throw new MissionConflict('O que essa missão trouxe já foi aberto. Abra a tela de novo.');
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
  /** Missions sent, in the order they were sent. */
  getMissions(): Promise<Mission[]>;
  /**
   * Records a mission sent now, checking against what is stored in the same write (one at
   * a time, two per day, a captured Pokémon that isn't the companion, a place of its type).
   * Throws MissionConflict, writing nothing, when it no longer fits.
   */
  startMission(mission: Mission, typesOf: (pokemonId: number) => readonly string[]): Promise<void>;
  /**
   * Records what a mission brought (`claimed` with claimedAt and reward) and, when a new
   * Pokémon came with it, its Pokédex row, all in one write. Throws MissionConflict,
   * writing nothing, if it was already opened.
   */
  claimMission(claimed: Mission, friend?: CollectionEntry): Promise<void>;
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
