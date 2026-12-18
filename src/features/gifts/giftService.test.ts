import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { speciesIndex } from '@/domain/speciesIndex';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import {
  GiftForbidden,
  GiftRefused,
  checkModerator,
  codeState,
  enrollModerator,
  giftLink,
  leaveModeration,
  listGiftCodes,
  peekGift,
  redeemGift,
  userHash,
} from './giftService';

/** A fake gift server: answers by action and records what it was sent. */
function fakeServer(answers: Record<string, (body: Record<string, unknown>) => [number, object]>) {
  const calls: Record<string, unknown>[] = [];
  const doFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    calls.push(body);
    const answer = answers[String(body.action)];
    if (!answer) return new Response('{}', { status: 500 });
    const [status, json] = answer(body);
    return new Response(JSON.stringify(json), { status });
  });
  return { calls, doFetch: doFetch as unknown as typeof fetch };
}

const NOW = new Date('2026-12-20T15:00:00.000Z');
const CODE = 'PRES-ABCD-EF23';

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'vapid');
});
afterEach(() => vi.unstubAllEnvs());

describe('userHash', () => {
  it('is the SHA-256 of the id in hex', async () => {
    expect(await userHash('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('peekGift', () => {
  it('sends the code and the hashed id, never the id itself', async () => {
    const storage = createMemoryStorage('ash');
    const { calls, doFetch } = fakeServer({
      peek: () => [200, { status: 'ok', reward: { kind: 'coins', amount: 5 }, expiresAt: null }],
    });
    expect(await peekGift(storage, CODE, doFetch)).toEqual({
      status: 'ok',
      reward: { kind: 'coins', amount: 5 },
      expiresAt: null,
    });
    expect(calls[0]).toEqual({ action: 'peek', code: CODE, user: await userHash('ash') });
  });
});

describe('redeemGift', () => {
  it('keeps coins once, even when redeemed again', async () => {
    const storage = createMemoryStorage('ash');
    const reward = { kind: 'coins', amount: 5 };
    const { calls, doFetch } = fakeServer({
      peek: () => [200, { status: 'ok', reward, expiresAt: null }],
      redeem: () => [200, { status: 'ok', reward }],
    });
    const gift = await redeemGift(storage, CODE, speciesIndex, NOW, doFetch);
    expect(gift).toEqual({ code: CODE, dateKey: '2026-12-20', at: NOW.toISOString(), reward });
    await redeemGift(storage, CODE, speciesIndex, NOW, doFetch);
    expect(await storage.getGifts()).toEqual([gift]);
    expect(calls.map((c) => c.action)).toEqual(['peek', 'redeem']);
  });

  it('captures a gifted Pokémon, keeping when it was first met', async () => {
    const storage = createMemoryStorage('ash');
    await storage.saveCollectionEntry({
      pokemonId: 25,
      discoveredAt: '2026-12-01T10:00:00.000Z',
      captured: false,
      favorite: true,
    });
    const reward = { kind: 'pokemon', pokemonId: 25 };
    const { doFetch } = fakeServer({
      peek: () => [200, { status: 'ok', reward, expiresAt: null }],
      redeem: () => [200, { status: 'ok', reward }],
    });
    await redeemGift(storage, CODE, speciesIndex, NOW, doFetch);
    const pikachu = (await storage.getCollection())[25];
    expect(pikachu).toMatchObject({
      captured: true,
      favorite: true,
      discoveredAt: '2026-12-01T10:00:00.000Z',
      gift: CODE,
    });
    expect(pikachu?.gender).toMatch(/^(male|female)$/);
  });

  it('refuses a Pokémon already captured without spending the code', async () => {
    const storage = createMemoryStorage('ash');
    await storage.saveCollectionEntry({
      pokemonId: 25,
      discoveredAt: '2026-12-01T10:00:00.000Z',
      captured: true,
      favorite: false,
    });
    const { calls, doFetch } = fakeServer({
      peek: () => [200, { status: 'ok', reward: { kind: 'pokemon', pokemonId: 25 } }],
    });
    await expect(redeemGift(storage, CODE, speciesIndex, NOW, doFetch)).rejects.toThrow(
      'continua livre',
    );
    expect(calls.map((c) => c.action)).toEqual(['peek']);
    expect(await storage.getGifts()).toEqual([]);
  });

  it('refuses used, expired and unknown codes, and rewards this version does not know', async () => {
    const storage = createMemoryStorage('ash');
    for (const [status, text] of [
      ['used', 'já foi usado'],
      ['expired', 'venceu'],
      ['unknown', 'Não encontramos'],
    ]) {
      const { doFetch } = fakeServer({ peek: () => [200, { status }] });
      await expect(redeemGift(storage, CODE, speciesIndex, NOW, doFetch)).rejects.toThrow(text);
    }
    const { doFetch } = fakeServer({
      peek: () => [200, { status: 'ok', reward: { kind: 'item', item: 'future-orb', amount: 1 } }],
    });
    const error = await redeemGift(storage, CODE, speciesIndex, NOW, doFetch).catch((e) => e);
    expect(error).toBeInstanceOf(GiftRefused);
    expect(String(error.message)).toContain('Atualize o app');
  });
});

describe('moderation', () => {
  it('enrolls with its own key, forgets it when taken out, and can leave', async () => {
    const storage = createMemoryStorage('ash');
    let known = true;
    const { calls, doFetch } = fakeServer({
      enroll: (b) => (b.code === 'ABCDEFGHJKLM' ? [200, { ok: true }] : [403, { error: 'code' }]),
      check: () => (known ? [200, { ok: true }] : [403, { error: 'moderator' }]),
      leave: () => [200, { ok: true }],
    });
    await expect(enrollModerator(storage, 'ZZZZZZZZZZZZ', doFetch)).rejects.toBeInstanceOf(
      GiftForbidden,
    );
    expect(await storage.getModeratorKey()).toBeNull();

    const key = await enrollModerator(storage, 'ABCDEFGHJKLM', doFetch);
    expect(key.secret).toHaveLength(43);
    expect(await storage.getModeratorKey()).toEqual(key);
    expect(await checkModerator(storage, doFetch)).toBe(true);

    known = false;
    expect(await checkModerator(storage, doFetch)).toBe(false);
    expect(await storage.getModeratorKey()).toBeNull();

    await enrollModerator(storage, 'ABCDEFGHJKLM', doFetch);
    await leaveModeration(storage, doFetch);
    expect(await storage.getModeratorKey()).toBeNull();
    expect(calls.at(-1)?.action).toBe('leave');
  });

  it('lists codes, skipping rows it cannot read, and tells their state', async () => {
    const storage = createMemoryStorage('ash');
    await storage.saveModeratorKey({ id: 'id', secret: 'secret' });
    const row = {
      code: CODE,
      reward: { kind: 'extra' },
      note: 'Para a Misty',
      createdAt: '2026-12-01T10:00:00.000Z',
      expiresAt: '2026-12-31T10:00:00.000Z',
      cancelledAt: null,
      redeemedAt: null,
    };
    const { doFetch } = fakeServer({
      list: () => [200, { codes: [row, { ...row, reward: { kind: 'nope' } }] }],
    });
    const codes = await listGiftCodes(storage, doFetch);
    expect(codes).toEqual([row]);
    expect(codeState(codes[0]!, NOW)).toBe('open');
    expect(codeState(codes[0]!, new Date('2027-01-01T00:00:00.000Z'))).toBe('expired');
    expect(codeState({ ...codes[0]!, redeemedAt: NOW.toISOString() }, NOW)).toBe('used');
    expect(codeState({ ...codes[0]!, cancelledAt: NOW.toISOString() }, NOW)).toBe('cancelled');
  });

  it('builds the link a moderator shares', () => {
    expect(giftLink(CODE)).toBe('https://gabicaldana.github.io/pokedaily/presente/PRES-ABCD-EF23');
  });
});
