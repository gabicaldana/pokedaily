import { isDateKey } from '@/lib/date';
import { NO_COMPANION } from './companion';
import type {
  CollectionEntry,
  CompanionState,
  EvolutionEvent,
  Gender,
  HistoryEntry,
} from './models';

/** Everything the app keeps about one user (the skin lives apart, in localStorage). */
export interface UserData {
  userId: string;
  history: HistoryEntry[];
  collection: Record<number, CollectionEntry>;
  companion: CompanionState;
  /** Evolutions done, in the order they were made (the bag and the draw depend on it). */
  evolutions: EvolutionEvent[];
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
 * bond days. 3: the evolutions done. Versions 1 (no companion) and 2 still load, with no
 * evolutions.
 */
export const BACKUP_VERSION = 3;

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
    history: [...data.history].sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
    collection: data.collection,
    companion: data.companion,
    evolutions: data.evolutions,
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
    !(v.item === undefined || v.item === null || isSlug(v.item))
  ) {
    throw new BackupError('O histórico desta cópia está danificado.');
  }
  return {
    dateKey: v.dateKey,
    pokemonId: v.pokemonId,
    revealedAt: v.revealedAt,
    ...(v.late !== undefined ? { late: v.late } : {}),
    ...(v.item !== undefined ? { item: v.item } : {}),
  };
}

const isSlug = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 64 && /^[a-z0-9-]+$/.test(v);

const isGender = (v: unknown): v is Gender => v === 'female' || v === 'male';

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
    !(
      v.bondDays === undefined ||
      (typeof v.bondDays === 'number' && Number.isInteger(v.bondDays) && v.bondDays >= 0)
    ) ||
    !(v.evolvedFrom === undefined || isEvolvedFrom(v.evolvedFrom))
  ) {
    throw new BackupError('A Pokédex desta cópia está danificada.');
  }
  return {
    pokemonId: v.pokemonId,
    discoveredAt: v.discoveredAt,
    captured: v.captured,
    favorite: v.favorite,
    ...(v.gender !== undefined ? { gender: v.gender } : {}),
    ...(v.bondDays !== undefined ? { bondDays: v.bondDays } : {}),
    ...(v.evolvedFrom !== undefined
      ? { evolvedFrom: { pokemonId: v.evolvedFrom.pokemonId, dateKey: v.evolvedFrom.dateKey } }
      : {}),
  };
}

/**
 * The companion of a backup. Absent in version 1; a companion that isn't captured in
 * the copy is dropped, keeping the day already counted.
 */
function parseCompanion(
  v: unknown,
  collection: Readonly<Record<number, CollectionEntry>>,
): CompanionState {
  if (v === undefined) return NO_COMPANION;
  if (
    !isObject(v) ||
    !(v.pokemonId === null || isPokemonId(v.pokemonId)) ||
    !(v.lastBondDay === null || (typeof v.lastBondDay === 'string' && isDateKey(v.lastBondDay)))
  ) {
    throw new BackupError('O companheiro desta cópia está danificado.');
  }
  const pokemonId = v.pokemonId !== null && collection[v.pokemonId]?.captured ? v.pokemonId : null;
  return { pokemonId, lastBondDay: v.lastBondDay };
}

function parseEvolution(v: unknown): EvolutionEvent {
  if (
    !isObject(v) ||
    typeof v.dateKey !== 'string' ||
    !isDateKey(v.dateKey) ||
    !isPokemonId(v.from) ||
    !isPokemonId(v.to) ||
    v.from === v.to ||
    !(v.item === undefined || isSlug(v.item))
  ) {
    throw new BackupError('As evoluções desta cópia estão danificadas.');
  }
  return {
    dateKey: v.dateKey,
    from: v.from,
    to: v.to,
    ...(v.item !== undefined ? { item: v.item } : {}),
  };
}

/** Evolutions of a backup, in their order; absent before version 3. */
function parseEvolutions(v: unknown): EvolutionEvent[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BackupError('As evoluções desta cópia estão danificadas.');
  return v.map(parseEvolution);
}

/** Parses the text of a backup file, checking every field; throws BackupError. */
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

  // One draw per day; if a day appears twice, the later row wins (as when saving).
  const byDay = new Map<string, HistoryEntry>();
  for (const item of raw.history) {
    const entry = parseHistoryEntry(item);
    byDay.set(entry.dateKey, entry);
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
    history: [...byDay.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
    collection,
    companion: parseCompanion(raw.companion, collection),
    evolutions: parseEvolutions(raw.evolutions),
    ...(typeof raw.skin === 'string' ? { skin: raw.skin } : {}),
  };
}
