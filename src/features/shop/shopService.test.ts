import { describe, expect, it } from 'vitest';
import { bagFrom } from '@/domain/bag';
import { coinBalance } from '@/domain/coins';
import type { HistoryEntry } from '@/domain/models';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import { PurchaseConflict } from '@/services/storage/storage';
import { NO_COMPANION } from '@/domain/companion';
import { ShopError, buyItem } from './shopService';

/** Days revealed on time, one coin each. */
const onTime = (days: number): HistoryEntry[] =>
  Array.from({ length: days }, (_, i) => {
    const dateKey = `2026-11-${String(i + 1).padStart(2, '0')}`;
    return { dateKey, pokemonId: i + 1, revealedAt: `${dateKey}T12:00:00.000Z`, late: false };
  });

async function storageWith(days: number) {
  const storage = createMemoryStorage('misty', () => 'id');
  await storage.replaceAll({
    userId: 'misty',
    gifts: [],
    history: onTime(days),
    collection: {},
    companion: NO_COMPANION,
    evolutions: [],
    purchases: [],
    missions: [],
  });
  return storage;
}

const NOW = new Date(2026, 11, 15, 10, 30);

describe('buyItem', () => {
  it('saves the purchase at today’s price and puts the item in the bag', async () => {
    const storage = await storageWith(30);
    const purchase = await buyItem(storage, 'water-stone', NOW);
    expect(purchase).toEqual({
      dateKey: '2026-12-15',
      at: NOW.toISOString(),
      item: 'water-stone',
      price: 10,
    });
    await buyItem(storage, 'up-grade', NOW);
    const history = await storage.getHistory();
    const purchases = await storage.getPurchases();
    expect(coinBalance(history, purchases)).toBe(0);
    expect(bagFrom(history, [], purchases)).toEqual({ 'water-stone': 1, 'up-grade': 1 });
  });

  it('refuses when the coins are not enough, and items not on sale', async () => {
    const storage = await storageWith(9);
    await expect(buyItem(storage, 'fire-stone', NOW)).rejects.toBeInstanceOf(PurchaseConflict);
    await expect(buyItem(storage, 'master-ball', NOW)).rejects.toBeInstanceOf(ShopError);
    expect(await storage.getPurchases()).toEqual([]);
  });
});
