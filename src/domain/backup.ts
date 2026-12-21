import { isDateKey } from '@/lib/date';
import { sortPurchases } from './coins';
import { NO_COMPANION } from './companion';
import { entryKey } from './extraDraws';
import { isGiftCode, parseGiftReward, sortGifts } from './gifts';
import { missionKey, sortMissions } from './missions';
import { compareEntriesDesc } from './history';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  Gender,
  Gift,
  HistoryEntry,
  Mission,
  MissionKey,
  MissionReward,
  Purchase,
} from './models';

/** Everything the app keeps about one user (the skin lives apart, in localStorage). */
export interface UserData {
  userId: string;
  history: HistoryEntry[];
  collection: Record<number, CollectionEntry>;
  companion: CompanionState;
  /** Evolutions done, in the order they were made (the bag and the draw depend on it). */
  evolutions: EvolutionEvent[];
  /** Shop purchases; the coin balance is computed from them and the history. */
  purchases: Purchase[];
  /** Missions sent, oldest first (their rewards add coins and items). */
  missions: Mission[];
  /** Gift codes received, oldest first (coins, items, Pokémon and extra reveals). */
  gifts: Gift[];
}

/** File written by "Salvar cópia". */
export interface BackupFile extends UserData {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  skin?: string;
}

export const BACKUP_FORMAT = 'pokedaily-backup';
/**
 * 2: captures keep their gender and the item that came with them; the companion and its
 * bond days. 3: the evolutions done. 4: the shop purchases. 5: extra reveals (several
 * history entries on one day, told apart by `extra`) and the time of each evolution.
 * 6: the missions and the Pokémon they brought back. 7: night missions (order 0, to the
 * night walk) and no more than one day mission per Pokémon a day, with no cap on the day.
 * 8: gift codes received, extra reveals paid with a gift and Pokémon that came as gifts.
 * 9: the nature of each captured Pokémon (older copies get theirs rolled on opening).
 * Older versions still load, with what they lack left empty (no companion in 1, no
 * evolutions before 3, no purchases before 4, no extras before 5, no missions before 6,
 * no gifts before 8).
 */
export const BACKUP_VERSION = 9;

/** Oldest first; within a day, the day's own draw and then its extras in order. */
const oldestFirst = (a: HistoryEntry, b: HistoryEntry) => compareEntriesDesc(b, a);

/** A file that can't be restored; `message` is shown to the user as is. */
export class BackupError extends Error {
  override name = 'BackupError';
}

export function createBackup(data: UserData, skin?: string, now = new Date()): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    userId: data.userId,
    history: [...data.history].sort(oldestFirst),
    collection: data.collection,
    companion: data.companion,
    evolutions: data.evolutions,
    purchases: sortPurchases(data.purchases),
    missions: sortMissions(data.missions),
    gifts: sortGifts(data.gifts),
    ...(skin ? { skin } : {}),
  };
}

export function backupFileName(dateKey: string): string {
  return `pokedaily-copia-${dateKey}.json`;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isPokemonId = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 100_000;

const isTimestamp = (v: unknown): v is string =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v));

function parseHistoryEntry(v: unknown): HistoryEntry {
  if (
    !isObject(v) ||
    typeof v.dateKey !== 'string' ||
    !isDateKey(v.dateKey) ||
    !isPokemonId(v.pokemonId) ||
    !(v.revealedAt === null || isTimestamp(v.revealedAt)) ||
    !(v.late === undefined || typeof v.late === 'boolean') ||
    !(v.item === undefined || v.item === null || isSlug(v.item)) ||
    // An extra reveal has both its order and its price (0 when a gift paid for it); the
    // day's own draw has neither.
    !(v.extra === undefined
      ? v.price === undefined && v.gift === undefined
      : isExtraOrder(v.extra) &&
        (v.gift === undefined ? isPrice(v.price) : isGiftCode(v.gift) && v.price === 0))
  ) {
    throw new BackupError('O histórico desta cópia está danificado.');
  }
  return {
    dateKey: v.dateKey,
    pokemonId: v.pokemonId,
    revealedAt: v.revealedAt,
    ...(v.late !== undefined ? { late: v.late } : {}),
    ...(v.item !== undefined ? { item: v.item } : {}),
    ...(isExtraOrder(v.extra) ? { extra: v.extra, price: v.price as number } : {}),
    ...(isGiftCode(v.gift) ? { gift: v.gift } : {}),
  };
}

const isExtraOrder = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 1000;

const isSlug = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 64 && /^[a-z0-9-]+$/.test(v);

const isGender = (v: unknown): v is Gender => v === 'female' || v === 'male';

const isMissionKey = (v: unknown): v is MissionKey & Record<string, unknown> =>
  isObject(v) &&
  typeof v.dateKey === 'string' &&
  isDateKey(v.dateKey) &&
  typeof v.slot === 'number' &&
  Number.isInteger(v.slot) &&
  v.slot >= 0 &&
  v.slot <= 100;

const isEvolvedFrom = (v: unknown): v is CollectionEntry['evolvedFrom'] =>
  isObject(v) && isPokemonId(v.pokemonId) && typeof v.dateKey === 'string' && isDateKey(v.dateKey);

function parseCollectionEntry(v: unknown): CollectionEntry {
  if (
    !isObject(v) ||
    !isPokemonId(v.pokemonId) ||
    !isTimestamp(v.discoveredAt) ||
    typeof v.captured !== 'boolean' ||
    typeof v.favorite !== 'boolean' ||
    !(v.gender === undefined || isGender(v.gender)) ||
    !(v.nature === undefined || typeof v.nature === 'string') ||
    !(
      v.bondDays === undefined ||
      (typeof v.bondDays === 'number' && Number.isInteger(v.bondDays) && v.bondDays >= 0)
    ) ||
    !(v.evolvedFrom === undefined || isEvolvedFrom(v.evolvedFrom)) ||
    !(v.metOnMission === undefined || isMissionKey(v.metOnMission)) ||
    !(v.gift === undefined || isGiftCode(v.gift))
  ) {
    throw new BackupError('A Pokédex desta cópia está danificada.');
  }
  return {
    pokemonId: v.pokemonId,
    discoveredAt: v.discoveredAt,
    captured: v.captured,
    favorite: v.favorite,
    ...(v.gender !== undefined ? { gender: v.gender } : {}),
    ...(typeof v.nature === 'string' ? { nature: v.nature } : {}),
    ...(v.bondDays !== undefined ? { bondDays: v.bondDays } : {}),
    ...(v.evolvedFrom !== undefined
      ? { evolvedFrom: { pokemonId: v.evolvedFrom.pokemonId, dateKey: v.evolvedFrom.dateKey } }
      : {}),
    ...(isMissionKey(v.metOnMission)
      ? { metOnMission: { dateKey: v.metOnMission.dateKey, slot: v.metOnMission.slot } }
      : {}),
    ...(isGiftCode(v.gift) ? { gift: v.gift } : {}),
  };
}

/**
 * The companion of a backup; absent in version 1. Whether it is captured in the copy is
 * checked by domain/backupReview, which lists the fix.
 */
function parseCompanion(v: unknown): CompanionState {
  if (v === undefined) return NO_COMPANION;
  if (
    !isObject(v) ||
    !(v.pokemonId === null || isPokemonId(v.pokemonId)) ||
    !(v.lastBondDay === null || (typeof v.lastBondDay === 'string' && isDateKey(v.lastBondDay)))
  ) {
    throw new BackupError('O companheiro desta cópia está danificado.');
  }
  return { pokemonId: v.pokemonId, lastBondDay: v.lastBondDay };
}

function parseEvolution(v: unknown): EvolutionEvent {
  if (
    !isObject(v) ||
    typeof v.dateKey !== 'string' ||
    !isDateKey(v.dateKey) ||
    !isPokemonId(v.from) ||
    !isPokemonId(v.to) ||
    v.from === v.to ||
    !(v.item === undefined || isSlug(v.item)) ||
    !(v.at === undefined || isTimestamp(v.at))
  ) {
    throw new BackupError('As evoluções desta cópia estão danificadas.');
  }
  return {
    dateKey: v.dateKey,
    from: v.from,
    to: v.to,
    ...(v.item !== undefined ? { item: v.item } : {}),
    ...(v.at !== undefined ? { at: v.at } : {}),
  };
}

/** Evolutions of a backup, in their order; absent before version 3. */
function parseEvolutions(v: unknown): EvolutionEvent[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BackupError('As evoluções desta cópia estão danificadas.');
  return v.map(parseEvolution);
}

const isPrice = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 10_000;

function parsePurchase(v: unknown): Purchase {
  if (
    !isObject(v) ||
    typeof v.dateKey !== 'string' ||
    !isDateKey(v.dateKey) ||
    !isTimestamp(v.at) ||
    !isSlug(v.item) ||
    !isPrice(v.price)
  ) {
    throw new BackupError('As compras desta cópia estão danificadas.');
  }
  return { dateKey: v.dateKey, at: v.at, item: v.item, price: v.price };
}

/** Purchases of a backup, oldest first; absent before version 4. */
function parsePurchases(v: unknown): Purchase[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BackupError('As compras desta cópia estão danificadas.');
  return sortPurchases(v.map(parsePurchase));
}

const isMissionReward = (v: unknown): v is MissionReward =>
  isObject(v) &&
  typeof v.dateKey === 'string' &&
  isDateKey(v.dateKey) &&
  typeof v.coins === 'number' &&
  Number.isInteger(v.coins) &&
  v.coins >= 0 &&
  v.coins <= 1000 &&
  (v.item === null || isSlug(v.item)) &&
  (v.friend === null || isPokemonId(v.friend));

function parseMission(v: unknown): Mission {
  if (
    !isObject(v) ||
    !isMissionKey(v) ||
    !isSlug(v.place) ||
    !isPokemonId(v.pokemonId) ||
    !isTimestamp(v.startedAt) ||
    !isTimestamp(v.endsAt) ||
    // Received missions have both the time and what they brought; open ones have neither.
    !(v.claimedAt === undefined
      ? v.reward === undefined
      : isTimestamp(v.claimedAt) && isMissionReward(v.reward))
  ) {
    throw new BackupError('As missões desta cópia estão danificadas.');
  }
  const { reward } = v;
  return {
    dateKey: v.dateKey,
    slot: v.slot,
    place: v.place,
    pokemonId: v.pokemonId,
    startedAt: v.startedAt,
    endsAt: v.endsAt,
    ...(isMissionReward(reward) && isTimestamp(v.claimedAt)
      ? {
          claimedAt: v.claimedAt,
          reward: {
            dateKey: reward.dateKey,
            coins: reward.coins,
            item: reward.item,
            friend: reward.friend,
          },
        }
      : {}),
  };
}

/** Missions of a backup, oldest first; absent before version 6. One row per day and order. */
function parseMissions(v: unknown): Mission[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BackupError('As missões desta cópia estão danificadas.');
  const byKey = new Map<string, Mission>();
  for (const item of v) {
    const mission = parseMission(item);
    byKey.set(missionKey(mission), mission);
  }
  return sortMissions([...byKey.values()]);
}

function parseGift(v: unknown): Gift {
  const reward = isObject(v) ? parseGiftReward(v.reward) : null;
  if (
    !isObject(v) ||
    !isGiftCode(v.code) ||
    typeof v.dateKey !== 'string' ||
    !isDateKey(v.dateKey) ||
    !isTimestamp(v.at) ||
    !reward
  ) {
    throw new BackupError('Os presentes desta cópia estão danificados.');
  }
  return { code: v.code, dateKey: v.dateKey, at: v.at, reward };
}

/** Gifts of a backup, oldest first; absent before version 8. One row per code. */
function parseGifts(v: unknown): Gift[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BackupError('Os presentes desta cópia estão danificados.');
  const byCode = new Map<string, Gift>();
  for (const item of v) {
    const gift = parseGift(item);
    if (!byCode.has(gift.code)) byCode.set(gift.code, gift);
  }
  return sortGifts([...byCode.values()]);
}

/**
 * Parses the text of a backup file, checking every field; throws BackupError. Whether the
 * parts agree with each other is checked afterwards by reviewBackup (domain/backupReview).
 */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('Este arquivo não é uma cópia do PokéDaily.');
  }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) {
    throw new BackupError('Este arquivo não é uma cópia do PokéDaily.');
  }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) {
    throw new BackupError(
      'Esta cópia foi feita por uma versão mais nova do app. Atualize e tente de novo.',
    );
  }
  if (typeof raw.userId !== 'string' || !raw.userId.trim() || raw.userId.length > 200) {
    throw new BackupError('Esta cópia está danificada.');
  }
  if (!Array.isArray(raw.history) || !isObject(raw.collection)) {
    throw new BackupError('Esta cópia está danificada.');
  }

  // One row per day and extra; if one appears twice, the later row wins (as when saving).
  const byEntry = new Map<string, HistoryEntry>();
  for (const item of raw.history) {
    const entry = parseHistoryEntry(item);
    byEntry.set(entryKey(entry), entry);
  }

  const collection: Record<number, CollectionEntry> = {};
  for (const item of Object.values(raw.collection)) {
    const entry = parseCollectionEntry(item);
    collection[entry.pokemonId] = entry;
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: isTimestamp(raw.exportedAt) ? raw.exportedAt : new Date(0).toISOString(),
    userId: raw.userId,
    history: [...byEntry.values()].sort(oldestFirst),
    collection,
    companion: parseCompanion(raw.companion),
    evolutions: parseEvolutions(raw.evolutions),
    purchases: parsePurchases(raw.purchases),
    missions: parseMissions(raw.missions),
    gifts: parseGifts(raw.gifts),
    ...(typeof raw.skin === 'string' ? { skin: raw.skin } : {}),
  };
}
