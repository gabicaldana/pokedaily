import type { HabitatInfo } from '@/domain/habitat';
import { regionOfGeneration } from '@/domain/habitat';
import { HABITAT_LABELS } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icon';
import pastelStyles from './HabitatChips.pastel.module.css';
import pixelStyles from './HabitatChips.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

/** "Habitat: florestas" (only when official) + "Região de Kanto". */
export function HabitatChips({
  habitat,
  rawHabitat,
  generation,
}: {
  habitat: HabitatInfo;
  rawHabitat: string | null;
  generation: number;
}) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const region = regionOfGeneration(generation);
  const habitatLabel = habitat.official && rawHabitat ? HABITAT_LABELS[rawHabitat] : undefined;
  if (!region && !habitatLabel) return null;
  return (
    <ul className={styles.chips}>
      {habitatLabel && (
        <li className={styles.chip}>
          <Icon name="pin" size={16} />
          Habitat: {habitatLabel}
        </li>
      )}
      {region && (
        <li className={styles.chip}>
          <Icon name="compass" size={16} />
          Região de {region}
        </li>
      )}
    </ul>
  );
}
