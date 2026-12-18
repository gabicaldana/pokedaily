// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  GIFT_CODE_RE,
  giftExpiry,
  newGiftCode,
  parseGiftRequest,
  parseGiftReward,
  peekStatus,
  sha256Hex,
} from './gift.ts';

const ID = '3f2b8c1e-9a4d-4e6f-8b21-5c7d9e0a1b2c';
const SECRET = 'a'.repeat(43);
const USER = 'b'.repeat(64);
const CODE = 'PRES-AB2C-XY9Z';
const auth = { id: ID, secret: SECRET };

describe('parseGiftReward', () => {
  it('accepts each kind within its limits', () => {
    for (const reward of [
      { kind: 'coins', amount: 1 },
      { kind: 'coins', amount: 100 },
      { kind: 'item', item: 'moon-stone', amount: 10 },
      { kind: 'pokemon', pokemonId: 150 },
      { kind: 'pokemon', pokemonId: 1025 },
      { kind: 'extra' },
    ]) {
      expect(parseGiftReward(reward)).toEqual(reward);
    }
  });

  it('refuses anything else', () => {
    for (const reward of [
      null,
      { kind: 'coins', amount: 0 },
      { kind: 'coins', amount: 101 },
      { kind: 'coins', amount: 1.5 },
      { kind: 'item', item: 'Moon Stone', amount: 1 },
      { kind: 'item', item: 'moon-stone', amount: 11 },
      { kind: 'item', item: 'moon-stone' },
      { kind: 'pokemon', pokemonId: 0 },
      { kind: 'pokemon', pokemonId: 1026 },
      { kind: 'extra', amount: 2 },
      { kind: 'shiny' },
    ]) {
      expect(parseGiftReward(reward), JSON.stringify(reward)).toBeNull();
    }
  });
});

describe('parseGiftRequest', () => {
  it('reads peek and redeem', () => {
    for (const action of ['peek', 'redeem']) {
      const body = { action, code: CODE, user: USER };
      expect(parseGiftRequest(body)).toEqual(body);
    }
  });

  it('reads the moderator actions', () => {
    const enroll = { action: 'enroll', code: 'ABCDEFGHJKLM', ...auth };
    expect(parseGiftRequest(enroll)).toEqual(enroll);
    for (const action of ['check', 'list', 'leave']) {
      expect(parseGiftRequest({ action, ...auth })).toEqual({ action, ...auth });
    }
    const cancel = { action: 'cancel', code: CODE, ...auth };
    expect(parseGiftRequest(cancel)).toEqual(cancel);
    const create = {
      action: 'create',
      reward: { kind: 'coins', amount: 20 },
      days: 30,
      note: '  Para a Ana  ',
      ...auth,
    };
    expect(parseGiftRequest(create)).toEqual({ ...create, note: 'Para a Ana' });
    expect(parseGiftRequest({ ...create, note: '   ', days: null })).toMatchObject({
      note: null,
      days: null,
    });
  });

  it('refuses malformed requests', () => {
    const create = { action: 'create', reward: { kind: 'extra' }, days: 7, note: null, ...auth };
    for (const body of [
      null,
      { action: 'peek', code: 'PRES-AB2C-XY9', user: USER },
      { action: 'peek', code: 'PRES-AB1C-XY9Z', user: USER }, // 1 is not used
      { action: 'peek', code: CODE, user: 'x' },
      { action: 'redeem', code: CODE, user: USER, extra: 1 },
      { action: 'enroll', code: 'ABCDEFGHJKL', ...auth },
      { action: 'enroll', code: 'ABCDEFGHIJKL', ...auth }, // I is not used
      { action: 'list', id: 'nope', secret: SECRET },
      { action: 'list', id: ID, secret: 'short' },
      { action: 'cancel', code: 'x', ...auth },
      { ...create, days: 15 },
      { ...create, note: 'x'.repeat(81) },
      { ...create, note: '<b>oi</b>' },
      { ...create, reward: { kind: 'coins', amount: 500 } },
      { action: 'delete', ...auth },
    ]) {
      expect(parseGiftRequest(body), JSON.stringify(body)).toBeNull();
    }
  });
});

describe('newGiftCode', () => {
  it('makes codes of the expected shape, evenly from the bytes', () => {
    expect(newGiftCode(new Uint8Array([0, 1, 2, 3, 31, 32, 63, 255]))).toBe('PRES-ABCD-9A99');
    for (let i = 0; i < 50; i++) {
      expect(newGiftCode(crypto.getRandomValues(new Uint8Array(8)))).toMatch(GIFT_CODE_RE);
    }
    expect(() => newGiftCode(new Uint8Array(7))).toThrow();
  });
});

describe('giftExpiry', () => {
  it('counts whole days from now', () => {
    const now = new Date('2026-12-19T10:00:00.000Z');
    expect(giftExpiry(7, now)).toBe('2026-12-26T10:00:00.000Z');
    expect(giftExpiry(30, now)).toBe('2027-01-18T10:00:00.000Z');
    expect(giftExpiry(null, now)).toBeNull();
  });
});

describe('peekStatus', () => {
  const now = new Date('2026-12-19T10:00:00.000Z');
  const row = {
    reward: { kind: 'extra' },
    expires_at: '2026-12-20T00:00:00.000Z',
    cancelled_at: null,
    redeemed_at: null,
    redeemed_by: null,
  };

  it('tells what can happen to a code', () => {
    expect(peekStatus(null, USER, now)).toBe('unknown');
    expect(peekStatus(row, USER, now)).toBe('ok');
    expect(peekStatus({ ...row, expires_at: null }, USER, now)).toBe('ok');
    expect(peekStatus({ ...row, expires_at: now.toISOString() }, USER, now)).toBe('expired');
    expect(peekStatus({ ...row, cancelled_at: now.toISOString() }, USER, now)).toBe('cancelled');
    const redeemed = { ...row, redeemed_at: now.toISOString(), redeemed_by: USER };
    expect(peekStatus(redeemed, USER, now)).toBe('mine');
    expect(peekStatus(redeemed, 'c'.repeat(64), now)).toBe('used');
  });
});

describe('sha256Hex', () => {
  it('matches the SQL sha256 of the same text', async () => {
    // Same as SQL: select encode(sha256(convert_to('abc', 'UTF8')), 'hex')
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
