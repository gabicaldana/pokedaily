import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Icon } from '@/components/ui/Icon';
import { ShopScreen } from '@/features/shop/ShopScreen';
import pastelStyles from './PokemonDetailPage.pastel.module.css';
import pixelStyles from './PokemonDetailPage.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

/** /mochila/loja: evolution items for coins. */
export function ShopPage() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const navigate = useNavigate();
  const back = (
    <button
      type="button"
      className={styles.back}
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/mochila'))}
      aria-label="Voltar"
    >
      <Icon name="arrow-left" size={32} />
    </button>
  );
  return (
    <>
      <PageHeader leading={back} eyebrow="Mochila" title="Loja" />
      <ShopScreen />
    </>
  );
}
