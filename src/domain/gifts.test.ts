import { describe, expect, it } from 'vitest';
import type { Gift, HistoryEntry } from './models';
import { describeGiftReward, giftCoins, giftItems, readCode, unusedExtraGifts } from './gifts';

const gift = (code: string, dateKey: string, reward: Gift['reward']): Gift => ({
  code,
  dateKey,
  at: `${dateKey}T12:00:00.000Z`,
  reward,
});

describe('readCode', () => {
  it('reads gift codes typed in any way, and links', () => {
    for (const input of [
      'PRES-AB23-CD45',
      'pres-ab23-cd45',
      ' PRES AB23 CD45 ',
      'AB23CD45',
      'ab23-cd45',
      'https://gabicaldana.github.io/pokedaily/presente/PRES-AB23-CD45',
    ]) {
      expect(readCode(input)).toEqual({ kind: 'gift', code: 'PRES-AB23-CD45' });
    }
  });

  it('reads a gift code with letters only as a gift, not as the moderator code', () => {
    expect(readCode('PRES-ABCD-EFGH')).toEqual({ kind: 'gift', code: 'PRES-ABCD-EFGH' });
    expect(readCode('presabcdefgh')).toEqual({ kind: 'gift', code: 'PRES-ABCD-EFGH' });
  });

  it('reads 12 other letters as the moderator code', () => {
    expect(readCode('abcd-efgh-jklm')).toEqual({ kind: 'moderator', code: 'ABCDEFGHJKLM' });
  });

  it('refuses anything else', () => {
    for (const input of ['', 'PRES-AB2', 'PRES-AB2O-CD45', 'ABCDEFGHIJKL', 'presente/%E0%A4%A']) {
      expect(readCode(input)).toEqual({ kind: 'invalid' });
    }
  });
});

describe('derived from gifts', () => {
  const gifts = [
    gift('PRES-AAAA-AAAA', '2026-12-01', { kind: 'coins', amount: 5 }),
    gift('PRES-BBBB-BBBB', '2026-12-03', { kind: 'coins', amount: 2 }),
    gift('PRES-CCCC-CCCC', '2026-12-02', { kind: 'item', item: 'moon-stone', amount: 2 }),
    gift('PRES-DDDD-DDDD', '2026-12-02', { kind: 'extra' }),
    gift('PRES-EEEE-EEEE', '2026-12-01', { kind: 'extra' }),
  ];

  it('adds coins, up to a day when asked', () => {
    expect(giftCoins(gifts)).toBe(7);
    expect(giftCoins(gifts, '2026-12-02')).toBe(5);
  });

  it('puts one bag row per item received', () => {
    expect(giftItems(gifts).map((i) => i.item)).toEqual(['moon-stone', 'moon-stone']);
  });

  it('keeps the extra reveals not used yet, oldest first', () => {
    const used: HistoryEntry = {
      dateKey: '2026-12-04',
      pokemonId: 39,
      revealedAt: '2026-12-04T13:00:00.000Z',
      extra: 1,
      price: 0,
      gift: 'PRES-EEEE-EEEE',
    };
    expect(unusedExtraGifts(gifts, []).map((g) => g.code)).toEqual([
      'PRES-EEEE-EEEE',
      'PRES-DDDD-DDDD',
    ]);
    expect(unusedExtraGifts(gifts, [used]).map((g) => g.code)).toEqual(['PRES-DDDD-DDDD']);
  });

  it('says what a reward is', () => {
    const names = { pokemon: () => 'Pikachu', item: () => 'Pedra da Lua' };
    expect(describeGiftReward({ kind: 'coins', amount: 1 }, names)).toBe('1 moeda');
    expect(describeGiftReward({ kind: 'coins', amount: 5 }, names)).toBe('5 moedas');
    expect(describeGiftReward({ kind: 'item', item: 'moon-stone', amount: 2 }, names)).toBe(
      '2 Pedra da Lua',
    );
    expect(describeGiftReward({ kind: 'pokemon', pokemonId: 25 }, names)).toBe('Pikachu');
    expect(describeGiftReward({ kind: 'extra' }, names)).toBe('1 revelação extra');
  });
});
