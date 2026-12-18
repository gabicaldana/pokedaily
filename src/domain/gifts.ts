import type { Gift, GiftReward, HistoryEntry } from './models';

/**
 * Gift codes (Stage 11.7). A moderator creates a code on the server; whoever redeems it
 * first gets coins, items, a Pokémon (already captured) or an extra reveal to use any
 * day. The server keeps each code single use; the app keeps what it received as a list of
 * gifts, and coins, the bag and the draw are derived from it like from the rest.
 * The server checks the same shapes in supabase/functions/_shared/gift.ts.
 */

/** 32 characters, no I, O, 0 or 1. */
const GIFT_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GIFT_CODE_RE = /^PRES-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
/** The moderator code: 12 letters, no I or O. */
export const MODERATOR_CODE_RE = /^[A-HJ-NP-Z]{12}$/;

export const GIFT_COINS_MAX = 100;
export const GIFT_ITEMS_MAX = 10;
export const MAX_SPECIES = 1025;

export const isGiftCode = (v: unknown): v is string =>
  typeof v === 'string' && GIFT_CODE_RE.test(v);

/** What the user typed in the code field. */
export type CodeInput =
  { kind: 'gift'; code: string } | { kind: 'moderator'; code: string } | { kind: 'invalid' };

/**
 * Reads a typed or pasted code: case, spaces and dashes don't matter, and a whole link
 * (…/presente/PRES-AB23-CD45) works too. 8 characters, with or without "PRES", are a gift
 * code; any other 12 letters are the moderator code. "PRES" + 8 letters is read as a
 * gift: about 1 gift code in 10 has no digit, while a moderator code starts with PRES
 * about once in 330 thousand (then make a new one).
 */
export function readCode(input: string): CodeInput {
  let fromLink = /presente\/([^/?#]+)/i.exec(input)?.[1] ?? input;
  try {
    fromLink = decodeURIComponent(fromLink);
  } catch {
    return { kind: 'invalid' };
  }
  const plain = fromLink.toUpperCase().replace(/[\s-]/g, '');
  const gift = plain.startsWith('PRES') && plain.length === 12;
  if (!gift && /^[A-Z]{12}$/.test(plain)) {
    return MODERATOR_CODE_RE.test(plain) ? { kind: 'moderator', code: plain } : { kind: 'invalid' };
  }
  const body = gift ? plain.slice(4) : plain;
  if (body.length !== 8 || [...body].some((c) => !GIFT_CHARS.includes(c))) {
    return { kind: 'invalid' };
  }
  return { kind: 'gift', code: `PRES-${body.slice(0, 4)}-${body.slice(4)}` };
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

const isSlug = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 64 && /^[a-z0-9-]+$/.test(v);

/** A reward as the server sends it (and backups keep it); null when anything is off. */
export function parseGiftReward(v: unknown): GiftReward | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const keys = Object.keys(r).sort().join(',');
  switch (r.kind) {
    case 'coins':
      return keys === 'amount,kind' && isInt(r.amount, 1, GIFT_COINS_MAX)
        ? { kind: 'coins', amount: r.amount }
        : null;
    case 'item':
      return keys === 'amount,item,kind' && isSlug(r.item) && isInt(r.amount, 1, GIFT_ITEMS_MAX)
        ? { kind: 'item', item: r.item, amount: r.amount }
        : null;
    case 'pokemon':
      return keys === 'kind,pokemonId' && isInt(r.pokemonId, 1, MAX_SPECIES)
        ? { kind: 'pokemon', pokemonId: r.pokemonId }
        : null;
    case 'extra':
      return keys === 'kind' ? { kind: 'extra' } : null;
    default:
      return null;
  }
}

/** Coins received as gifts (all of them, or up to and including `untilKey`). */
export function giftCoins(gifts: readonly Gift[], untilKey?: string): number {
  let coins = 0;
  for (const g of gifts) {
    if (g.reward.kind === 'coins' && (untilKey === undefined || g.dateKey <= untilKey)) {
      coins += g.reward.amount;
    }
  }
  return coins;
}

/** Items received as gifts, one row per unit, with the day they came. */
export function giftItems(gifts: readonly Gift[]): { dateKey: string; item: string }[] {
  return gifts.flatMap((g) =>
    g.reward.kind === 'item'
      ? Array.from({ length: g.reward.amount }, () => ({
          dateKey: g.dateKey,
          item: (g.reward as { item: string }).item,
        }))
      : [],
  );
}

/** Extra reveal gifts not used yet, oldest first: the next one used is the first. */
export function unusedExtraGifts(gifts: readonly Gift[], history: readonly HistoryEntry[]): Gift[] {
  const used = new Set(history.flatMap((h) => (h.gift ? [h.gift] : [])));
  return sortGifts(gifts).filter((g) => g.reward.kind === 'extra' && !used.has(g.code));
}

/** Gifts in the order they were received. */
export function sortGifts(gifts: readonly Gift[]): Gift[] {
  return [...gifts].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.at.localeCompare(b.at));
}

export interface GiftNames {
  pokemon: (id: number) => string;
  item: (slug: string) => string;
}

/** "50 moedas", "3 Pedra da Lua", "Pikachu" or "1 revelação extra". */
export function describeGiftReward(reward: GiftReward, names: GiftNames): string {
  switch (reward.kind) {
    case 'coins':
      return reward.amount === 1 ? '1 moeda' : `${reward.amount} moedas`;
    case 'item':
      return `${reward.amount} ${names.item(reward.item)}`;
    case 'pokemon':
      return names.pokemon(reward.pokemonId);
    case 'extra':
      return '1 revelação extra';
  }
}
