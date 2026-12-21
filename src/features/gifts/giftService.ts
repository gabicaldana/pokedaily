import { rollGender } from '@/domain/gender';
import { rollNature } from '@/domain/natures';
import { parseGiftReward } from '@/domain/gifts';
import { CATALOG_ITEMS } from '@/domain/itemCatalog';
import type { CollectionEntry, Gift, GiftReward, SpeciesIndexEntry } from '@/domain/models';
import { toDateKey } from '@/lib/date';
import { randomSecret, readPushConfig } from '@/features/notifications/pushService';
import type { AppStorage, ModeratorKey } from '@/services/storage/storage';

/**
 * Gift codes on the app side (Stage 11.7): looking a code up, redeeming it and keeping
 * what came, and the moderator's calls. The server is the gift Edge Function; it only
 * ever sees the code and a hash of this install's id.
 */

/** Where gift codes open the app: the link a moderator shares. */
export const GIFT_LINK_BASE = 'https://gabicaldana.github.io/pokedaily/presente/';
export const giftLink = (code: string) => `${GIFT_LINK_BASE}${code}`;

/** The server couldn't be reached or answered something unexpected. */
export class GiftServerError extends Error {
  override name = 'GiftServerError';
}

/** The moderator code was wrong, or this device is no longer a moderator. */
export class GiftForbidden extends Error {
  override name = 'GiftForbidden';
}

/** Something the user should read as is (code already used, Pokémon already captured…). */
export class GiftRefused extends Error {
  override name = 'GiftRefused';
}

type Fetch = typeof fetch;

async function callGift(body: Record<string, unknown>, doFetch: Fetch = fetch): Promise<unknown> {
  const config = readPushConfig();
  if (!config) throw new GiftServerError('O servidor de presentes não está configurado.');
  let response: Response;
  try {
    response = await doFetch(`${config.url}/functions/v1/gift`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: config.publishableKey },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new GiftServerError('Sem conexão com o servidor de presentes.', { cause: error });
  }
  if (response.status === 403) throw new GiftForbidden('forbidden');
  if (!response.ok) {
    throw new GiftServerError(`O servidor de presentes respondeu ${response.status}.`);
  }
  try {
    return await response.json();
  } catch (error) {
    throw new GiftServerError('O servidor de presentes respondeu algo inesperado.', {
      cause: error,
    });
  }
}

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** SHA-256 of this install's id, as 64 hex characters: the server never sees the id. */
export async function userHash(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type GiftStatus = 'ok' | 'mine' | 'used' | 'expired' | 'cancelled' | 'unknown';

export type GiftPeek =
  | { status: 'ok' | 'mine'; reward: GiftReward; expiresAt: string | null }
  | { status: 'used' | 'expired' | 'cancelled' | 'unknown' };

/** The words for a code that can't be redeemed. */
export const GIFT_STATUS_TEXT: Record<Exclude<GiftStatus, 'ok' | 'mine'>, string> = {
  used: 'Este código já foi usado.',
  expired: 'Este código venceu.',
  cancelled: 'Este código foi cancelado.',
  unknown: 'Não encontramos este código. Confira as letras e tente de novo.',
};

/** Whether this version of the app knows what the reward is (an item or a species). */
export function knownReward(reward: GiftReward, index: readonly SpeciesIndexEntry[]): boolean {
  if (reward.kind === 'item') return CATALOG_ITEMS.includes(reward.item);
  if (reward.kind === 'pokemon') return index.some((s) => s.id === reward.pokemonId);
  return true;
}

function readReward(v: unknown): GiftReward {
  const reward = parseGiftReward(v);
  if (!reward) throw new GiftServerError('O servidor de presentes respondeu algo inesperado.');
  return reward;
}

/** Looks a code up without using it. */
export async function peekGift(
  storage: AppStorage,
  code: string,
  doFetch?: Fetch,
): Promise<GiftPeek> {
  const user = await userHash(await storage.getUserId());
  const r = record(await callGift({ action: 'peek', code, user }, doFetch));
  switch (r.status) {
    case 'ok':
    case 'mine':
      return {
        status: r.status,
        reward: readReward(r.reward),
        expiresAt: typeof r.expiresAt === 'string' ? r.expiresAt : null,
      };
    case 'used':
    case 'expired':
    case 'cancelled':
    case 'unknown':
      return { status: r.status };
    default:
      throw new GiftServerError('O servidor de presentes respondeu algo inesperado.');
  }
}

/** The collection row of a gifted Pokémon: captured, keeping when it was first met. */
export function giftPokemonEntry(
  userId: string,
  code: string,
  species: SpeciesIndexEntry,
  existing: CollectionEntry | undefined,
  now: Date,
): CollectionEntry {
  const seed = `${userId}:gift:${code}`;
  const gender = rollGender(species.genderRate, seed);
  return {
    pokemonId: species.id,
    discoveredAt: existing?.discoveredAt ?? now.toISOString(),
    captured: true,
    favorite: existing?.favorite ?? false,
    ...(gender ? { gender } : {}),
    nature: rollNature(seed),
    gift: code,
  };
}

/**
 * Redeems a code and keeps the gift. A Pokémon already captured is refused before the
 * code is spent, so it stays free for someone else. Redeeming again from the same install
 * (after a failure on the way back) gets the same reward and only records it once.
 */
export async function redeemGift(
  storage: AppStorage,
  code: string,
  index: readonly SpeciesIndexEntry[],
  now: Date = new Date(),
  doFetch?: Fetch,
): Promise<Gift> {
  const [userId, gifts, collection] = await Promise.all([
    storage.getUserId(),
    storage.getGifts(),
    storage.getCollection(),
  ]);
  const kept = gifts.find((g) => g.code === code);
  if (kept) return kept;

  const peek = await peekGift(storage, code, doFetch);
  if (peek.status !== 'ok' && peek.status !== 'mine') {
    throw new GiftRefused(GIFT_STATUS_TEXT[peek.status]);
  }
  if (!knownReward(peek.reward, index)) {
    throw new GiftRefused('Este presente é novo demais para esta versão. Atualize o app.');
  }
  if (peek.reward.kind === 'pokemon' && collection[peek.reward.pokemonId]?.captured) {
    throw new GiftRefused(
      'Você já capturou este Pokémon. O código continua livre para outra pessoa.',
    );
  }

  const r = record(
    await callGift({ action: 'redeem', code, user: await userHash(userId) }, doFetch),
  );
  if (r.status !== 'ok') {
    const status = r.status as keyof typeof GIFT_STATUS_TEXT;
    throw new GiftRefused(GIFT_STATUS_TEXT[status] ?? GIFT_STATUS_TEXT.unknown);
  }
  const reward = readReward(r.reward);
  const gift: Gift = { code, dateKey: toDateKey(now), at: now.toISOString(), reward };
  const species =
    reward.kind === 'pokemon' ? index.find((s) => s.id === reward.pokemonId) : undefined;
  const pokemon = species
    ? giftPokemonEntry(userId, code, species, collection[species.id], now)
    : undefined;
  await storage.saveGift(gift, pokemon);
  return gift;
}

// ── Moderator ───────────────────────────────────────────────────────────────

/** Turns this device into a moderator with the 12-letter code (wrong code: GiftForbidden). */
export async function enrollModerator(
  storage: AppStorage,
  code: string,
  doFetch?: Fetch,
): Promise<ModeratorKey> {
  const key: ModeratorKey = { id: crypto.randomUUID(), secret: randomSecret() };
  await callGift({ action: 'enroll', code, ...key }, doFetch);
  await storage.saveModeratorKey(key);
  return key;
}

/** Whether the server still knows this device; a device taken out forgets its key. */
export async function checkModerator(storage: AppStorage, doFetch?: Fetch): Promise<boolean> {
  const key = await storage.getModeratorKey();
  if (!key) return false;
  try {
    await callGift({ action: 'check', ...key }, doFetch);
    return true;
  } catch (error) {
    if (error instanceof GiftForbidden) {
      await storage.saveModeratorKey(null);
      return false;
    }
    // Offline: keep the key and show the panel; the calls will say if it fails.
    return true;
  }
}

/** Takes this device out of moderation, on the server and here. */
export async function leaveModeration(storage: AppStorage, doFetch?: Fetch): Promise<void> {
  const key = await storage.getModeratorKey();
  if (key) {
    try {
      await callGift({ action: 'leave', ...key }, doFetch);
    } catch (error) {
      if (!(error instanceof GiftForbidden)) throw error;
    }
  }
  await storage.saveModeratorKey(null);
}

async function moderatorKey(storage: AppStorage): Promise<ModeratorKey> {
  const key = await storage.getModeratorKey();
  if (!key) throw new GiftForbidden('forbidden');
  return key;
}

export type GiftDays = 7 | 30 | null;

export interface CreatedGift {
  code: string;
  expiresAt: string | null;
}

export async function createGiftCode(
  storage: AppStorage,
  reward: GiftReward,
  days: GiftDays,
  note: string,
  doFetch?: Fetch,
): Promise<CreatedGift> {
  const key = await moderatorKey(storage);
  const r = record(
    await callGift({ action: 'create', ...key, reward, days, note: note.trim() || null }, doFetch),
  );
  if (typeof r.code !== 'string') {
    throw new GiftServerError('O servidor de presentes respondeu algo inesperado.');
  }
  return { code: r.code, expiresAt: typeof r.expiresAt === 'string' ? r.expiresAt : null };
}

export interface GiftCodeRow {
  code: string;
  reward: GiftReward;
  note: string | null;
  createdAt: string;
  expiresAt: string | null;
  cancelledAt: string | null;
  redeemedAt: string | null;
}

const str = (v: unknown) => (typeof v === 'string' ? v : null);

export async function listGiftCodes(storage: AppStorage, doFetch?: Fetch): Promise<GiftCodeRow[]> {
  const key = await moderatorKey(storage);
  const r = record(await callGift({ action: 'list', ...key }, doFetch));
  if (!Array.isArray(r.codes)) {
    throw new GiftServerError('O servidor de presentes respondeu algo inesperado.');
  }
  return r.codes.flatMap((v): GiftCodeRow[] => {
    const row = record(v);
    const reward = parseGiftReward(row.reward);
    const code = str(row.code);
    const createdAt = str(row.createdAt);
    if (!reward || !code || !createdAt) return [];
    return [
      {
        code,
        reward,
        note: str(row.note),
        createdAt,
        expiresAt: str(row.expiresAt),
        cancelledAt: str(row.cancelledAt),
        redeemedAt: str(row.redeemedAt),
      },
    ];
  });
}

/** Cancels a code nobody used yet; false when it was used (or cancelled) meanwhile. */
export async function cancelGiftCode(
  storage: AppStorage,
  code: string,
  doFetch?: Fetch,
): Promise<boolean> {
  const key = await moderatorKey(storage);
  const r = record(await callGift({ action: 'cancel', ...key, code }, doFetch));
  return r.cancelled === true;
}

/** How a code in the panel stands now. */
export type CodeState = 'open' | 'used' | 'expired' | 'cancelled';

export function codeState(row: GiftCodeRow, now: Date): CodeState {
  if (row.redeemedAt) return 'used';
  if (row.cancelledAt) return 'cancelled';
  if (row.expiresAt && Date.parse(row.expiresAt) <= now.getTime()) return 'expired';
  return 'open';
}
