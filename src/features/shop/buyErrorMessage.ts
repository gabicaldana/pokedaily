import { PurchaseConflict } from '@/services/storage/storage';
import { ShopError } from './shopService';

/** The message shown when a purchase fails. */
export const buyErrorMessage = (error: unknown) =>
  error instanceof PurchaseConflict || error instanceof ShopError
    ? error.message
    : 'Não deu para concluir a compra. Tente de novo.';
