import type { Purchase } from '@/domain/models';
import { itemPrice } from '@/domain/shop';
import { toDateKey } from '@/lib/date';
import type { AppStorage } from '@/services/storage/storage';

/** The item asked for is not on sale (an old screen, a damaged link). */
export class ShopError extends Error {
  override name = 'ShopError';
}

/**
 * Buys one item at today's price. The storage checks the balance in the same transaction
 * that saves the purchase, so a double tap can't spend twice: it throws PurchaseConflict.
 */
export async function buyItem(
  storage: AppStorage,
  item: string,
  now: Date = new Date(),
): Promise<Purchase> {
  const price = itemPrice(item);
  if (price === null) throw new ShopError('Este item não está à venda.');
  const purchase: Purchase = { dateKey: toDateKey(now), at: now.toISOString(), item, price };
  await storage.savePurchase(purchase);
  return purchase;
}
