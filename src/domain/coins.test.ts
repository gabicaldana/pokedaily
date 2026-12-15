import { describe, expect, it } from 'vitest';
import { bagFrom } from './bag';
import { coinBalance, coinsEarned, coinsSpent, sortPurchases } from './coins';
import type { HistoryEntry, Purchase } from './models';

const history: HistoryEntry[] = [
  { dateKey: '2026-12-01', pokemonId: 1, revealedAt: '2026-12-01T09:00:00.000Z', late: false },
  // Revealed late from the History: no coin.
  { dateKey: '2026-12-02', pokemonId: 4, revealedAt: '2026-12-04T09:00:00.000Z', late: true },
  // Not revealed: no coin.
  { dateKey: '2026-12-03', pokemonId: 7, revealedAt: null },
  { dateKey: '2026-12-04', pokemonId: 25, revealedAt: '2026-12-04T23:00:00.000Z', late: false },
  // Older entry without the late flag, revealed on its own day (local time).
  { dateKey: '2026-12-05', pokemonId: 133, revealedAt: '2026-12-05T12:00:00' },
];

const buy = (dateKey: string, at: string, item: string, price: number): Purchase => ({
  dateKey,
  at: `${dateKey}T${at}:00.000Z`,
  item,
  price,
});

describe('coins', () => {
  it('earns one coin per day revealed on its own day, old days included', () => {
    expect(coinsEarned(history)).toBe(3);
    expect(coinsEarned(history, '2026-12-03')).toBe(1);
    expect(coinsEarned(history, '2026-12-04')).toBe(2);
    expect(coinsEarned([])).toBe(0);
  });

  it('takes the price of each purchase', () => {
    const purchases = [buy('2026-12-05', '10:00', 'fire-stone', 2)];
    expect(coinsSpent(purchases)).toBe(2);
    expect(coinBalance(history, purchases)).toBe(1);
    expect(coinBalance(history, [])).toBe(3);
  });

  it('orders purchases by day, then by time', () => {
    const a = buy('2026-12-05', '10:00', 'fire-stone', 10);
    const b = buy('2026-12-05', '09:00', 'water-stone', 10);
    const c = buy('2026-12-01', '23:00', 'up-grade', 20);
    expect(sortPurchases([a, b, c])).toEqual([c, b, a]);
  });

  it('puts what was bought in the bag', () => {
    const purchases = [
      buy('2026-12-05', '10:00', 'fire-stone', 10),
      buy('2026-12-05', '11:00', 'fire-stone', 10),
    ];
    expect(bagFrom([], [], purchases)).toEqual({ 'fire-stone': 2 });
  });
});
