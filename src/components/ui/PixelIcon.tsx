import { PixelSprite } from '@/components/pixel/PixelSprite';
import { pixelIconSprite, type PixelIconName } from '@/components/pixel/icons';

export type { PixelIconName };

interface Props {
  name: PixelIconName;
  /** Rendered size in px; multiples of 16 keep pixels perfectly square. */
  size?: number;
  className?: string;
  label?: string;
}

export function PixelIcon({ name, size = 32, className, label }: Props) {
  const { map, palette } = pixelIconSprite(name);
  return (
    <PixelSprite map={map} palette={palette} size={size} className={className} label={label} />
  );
}
