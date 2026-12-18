/**
 * Checks what the app sends to the `gift` Edge Function. Pure code with no imports, shared
 * by the function (Deno) and the tests (Vitest). Anything unexpected is rejected. The app
 * keeps its own copy of the reward rules in src/domain/gifts.ts.
 */

/** 32 characters, no I, O, 0 or 1: easy to read aloud and to type. */
export const GIFT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GIFT_CODE_RE = /^PRES-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
/** The moderator code: 12 letters, no I or O. */
export const MODERATOR_CODE_RE = /^[A-HJ-NP-Z]{12}$/;

export const MAX_SPECIES = 1025;
export const GIFT_COINS_MAX = 100;
export const GIFT_ITEMS_MAX = 10;
export const MAX_NOTE = 80;
/** How long a new code lasts, in days; null: until someone uses it. */
export const GIFT_DAYS = [7, 30, null] as const;
export type GiftDays = (typeof GIFT_DAYS)[number];

export type GiftReward =
  | { kind: 'coins'; amount: number }
  | { kind: 'item'; item: string; amount: number }
  | { kind: 'pokemon'; pokemonId: number }
  | { kind: 'extra' };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url
const USER_RE = /^[0-9a-f]{64}$/; // SHA-256 of the app's id, hex
const SLUG_RE = /^[a-z0-9-]{1,64}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

const keysOf = (v: Record<string, unknown>) => Object.keys(v).sort().join(',');

/** A reward as stored and sent; null when anything is off. */
export function parseGiftReward(v: unknown): GiftReward | null {
  if (!isRecord(v)) return null;
  const keys = keysOf(v);
  switch (v.kind) {
    case 'coins':
      return keys === 'amount,kind' && isInt(v.amount, 1, GIFT_COINS_MAX)
        ? { kind: 'coins', amount: v.amount }
        : null;
    case 'item':
      return keys === 'amount,item,kind' &&
        typeof v.item === 'string' &&
        SLUG_RE.test(v.item) &&
        isInt(v.amount, 1, GIFT_ITEMS_MAX)
        ? { kind: 'item', item: v.item, amount: v.amount }
        : null;
    case 'pokemon':
      return keys === 'kind,pokemonId' && isInt(v.pokemonId, 1, MAX_SPECIES)
        ? { kind: 'pokemon', pokemonId: v.pokemonId }
        : null;
    case 'extra':
      return keys === 'kind' ? { kind: 'extra' } : null;
    default:
      return null;
  }
}

/** Plain text for the moderator's own note: no control characters, no markup. */
function parseNote(v: unknown): string | null | undefined {
  if (v === null) return null;
  if (typeof v !== 'string') return undefined;
  const note = v.trim();
  if (note.length === 0) return null;
  // eslint-disable-next-line no-control-regex
  if (note.length > MAX_NOTE || /[\u0000-\u001f\u007f<>]/.test(note)) return undefined;
  return note;
}

export type GiftRequest =
  | { action: 'peek' | 'redeem'; code: string; user: string }
  | { action: 'enroll'; code: string; id: string; secret: string }
  | { action: 'check' | 'list' | 'leave'; id: string; secret: string }
  | { action: 'cancel'; id: string; secret: string; code: string }
  | {
      action: 'create';
      id: string;
      secret: string;
      reward: GiftReward;
      days: GiftDays;
      note: string | null;
    };

export const MAX_BODY_BYTES = 2048;

/** Returns the request, or null when anything is missing, extra or malformed. */
export function parseGiftRequest(body: unknown): GiftRequest | null {
  if (!isRecord(body)) return null;
  const keys = keysOf(body);
  const { action } = body;

  if (action === 'peek' || action === 'redeem') {
    if (keys !== 'action,code,user') return null;
    if (typeof body.code !== 'string' || !GIFT_CODE_RE.test(body.code)) return null;
    if (typeof body.user !== 'string' || !USER_RE.test(body.user)) return null;
    return { action, code: body.code, user: body.user };
  }

  if (typeof body.id !== 'string' || !UUID_RE.test(body.id)) return null;
  if (typeof body.secret !== 'string' || !SECRET_RE.test(body.secret)) return null;
  const { id, secret } = body;

  switch (action) {
    case 'enroll':
      return keys === 'action,code,id,secret' &&
        typeof body.code === 'string' &&
        MODERATOR_CODE_RE.test(body.code)
        ? { action, code: body.code, id, secret }
        : null;
    case 'check':
    case 'list':
    case 'leave':
      return keys === 'action,id,secret' ? { action, id, secret } : null;
    case 'cancel':
      return keys === 'action,code,id,secret' &&
        typeof body.code === 'string' &&
        GIFT_CODE_RE.test(body.code)
        ? { action, id, secret, code: body.code }
        : null;
    case 'create': {
      if (keys !== 'action,days,id,note,reward,secret') return null;
      const reward = parseGiftReward(body.reward);
      const note = parseNote(body.note);
      const days = GIFT_DAYS.find((d) => d === body.days);
      if (!reward || note === undefined || days === undefined) return null;
      return { action, id, secret, reward, days, note };
    }
    default:
      return null;
  }
}

/** A new code from 8 random bytes: each byte picks one of the 32 characters evenly. */
export function newGiftCode(bytes: Uint8Array): string {
  if (bytes.length < 8) throw new Error('newGiftCode: 8 random bytes needed');
  const chars = Array.from(bytes.slice(0, 8), (b) => GIFT_ALPHABET[b % 32]).join('');
  return `PRES-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** When a code made `now` stops working; null for none. */
export function giftExpiry(days: GiftDays, now: Date): string | null {
  return days === null ? null : new Date(now.getTime() + days * 86_400_000).toISOString();
}

/** SHA-256, hex. Only hashes of secrets and of the moderator code are stored. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** What `peek` answers about a code, from its row (null: no such code). */
export type PeekStatus = 'ok' | 'mine' | 'used' | 'expired' | 'cancelled' | 'unknown';

export interface GiftRow {
  reward: unknown;
  expires_at: string | null;
  cancelled_at: string | null;
  redeemed_at: string | null;
  redeemed_by: string | null;
}

export function peekStatus(row: GiftRow | null, user: string, now: Date): PeekStatus {
  if (!row) return 'unknown';
  if (row.redeemed_at !== null) return row.redeemed_by === user ? 'mine' : 'used';
  if (row.cancelled_at !== null) return 'cancelled';
  if (row.expires_at !== null && Date.parse(row.expires_at) <= now.getTime()) return 'expired';
  return 'ok';
}
