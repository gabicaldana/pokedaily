import evolutionItems from '@/data/evolution-items.json';
import type { Gender } from '@/domain/models';
import { useTerms } from '@/features/pokemon/queries';
import { useDexStyles } from '../useDexStyles';

const ITEM_SPRITES: Record<string, { sprite: string | null }> = evolutionItems;

interface Props {
  name: string;
  gender?: Gender;
  item: string | null;
  onClose: () => void;
}

/** Shown after the capture animation: the Pokémon's gender and the item that came along. */
export function CaptureReward({ name, gender, item, onClose }: Props) {
  const styles = useDexStyles();
  const terms = useTerms().data;
  if (!gender && !item) return null;

  const label = item && terms ? terms.item(item) : null;
  const sprite = item ? ITEM_SPRITES[item]?.sprite : null;

  return (
    <div className={styles.reward} role="status">
      {gender && (
        <p className={styles.rewardLine}>
          {name} é {gender === 'male' ? 'macho' : 'fêmea'}.
        </p>
      )}
      {item && (
        <div className={styles.rewardItem}>
          {sprite && (
            <img className={styles.rewardSprite} src={sprite} alt="" width={60} height={60} />
          )}
          <p className={styles.rewardLine}>
            Junto veio um item:{' '}
            <strong lang={label?.lang === 'en' ? 'en' : undefined}>{label?.text ?? '...'}</strong>.
            Ele fica guardado para evoluções.
          </p>
        </div>
      )}
      <button type="button" className={styles.rewardClose} onClick={onClose}>
        OK
      </button>
    </div>
  );
}
