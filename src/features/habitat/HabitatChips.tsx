import type { HabitatInfo } from '@/domain/habitat';
import { regionOfGeneration } from '@/domain/habitat';
import { HABITAT_LABELS } from '@/lib/i18n';
import { PixelIcon } from '@/components/ui/PixelIcon';
import styles from './HabitatChips.module.css';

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
  const region = regionOfGeneration(generation);
  const habitatLabel = habitat.official && rawHabitat ? HABITAT_LABELS[rawHabitat] : undefined;
  if (!region && !habitatLabel) return null;
  return (
    <ul className={styles.chips}>
      {habitatLabel && (
        <li className={styles.chip}>
          <PixelIcon name="pin" size={12} />
          Habitat: {habitatLabel}
        </li>
      )}
      {region && (
        <li className={styles.chip}>
          <PixelIcon name="compass" size={12} />
          Região de {region}
        </li>
      )}
    </ul>
  );
}
