import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/states';
import { Icon } from '@/components/ui/Icon';
import { isCatalogItem } from '@/domain/itemCatalog';
import { useItemName } from '@/features/companion/items';
import { ItemScreen } from '@/features/items/ItemScreen';
import pastelStyles from './PokemonDetailPage.pastel.module.css';
import pixelStyles from './PokemonDetailPage.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

/** /mochila/itens/:item: one evolution item's page. */
export function ItemPage() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const navigate = useNavigate();
  const item = useParams().item ?? '';
  const valid = isCatalogItem(item);
  const name = useItemName(valid ? item : undefined);

  const back = (
    <button
      type="button"
      className={styles.back}
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/mochila/loja'))}
      aria-label="Voltar"
    >
      <Icon name="arrow-left" size={32} />
    </button>
  );

  if (!valid) {
    return (
      <>
        <PageHeader leading={back} title="Ops!" />
        <EmptyState icon="search" title="Item não encontrado">
          Esse item não existe no PokéDaily.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        leading={back}
        eyebrow="Item"
        title={<span lang={name?.lang}>{name?.text ?? '…'}</span>}
      />
      <ItemScreen item={item} />
    </>
  );
}
