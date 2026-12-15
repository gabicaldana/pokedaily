import { PageHeader } from '@/components/ui/PageHeader';
import { BagScreen } from '@/features/bag/BagScreen';
import { useBag } from '@/features/bag/useBag';
import { Wallet } from '@/features/shop/Wallet';
import { itemCountLabel } from '@/lib/i18n';

/** /mochila: the evolution items you hold (derived from the history, never stored). */
export function BagPage() {
  const { entries } = useBag();
  const total = entries?.reduce((sum, e) => sum + e.count, 0);
  return (
    <>
      <PageHeader eyebrow={total ? itemCountLabel(total) : undefined} title="Mochila" />
      <Wallet toShop />
      <BagScreen />
    </>
  );
}
