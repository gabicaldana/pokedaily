import type { ComponentType, SVGProps } from 'react';
import { useSkin } from '@/theme/useSkin';
import { CuteIcon, type CuteIconName } from './CuteIcon';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BallIcon,
  ClockIcon,
  GearIcon,
  SparkleIcon,
  SunIcon,
} from './icons';
import { PixelIcon, type PixelIconName } from './PixelIcon';

export type IconName = PixelIconName;

/** Pastel-skin equivalents for icons that have no CuteIcon counterpart. */
const PASTEL_LINE_ICONS: Partial<Record<IconName, ComponentType<SVGProps<SVGSVGElement>>>> = {
  sun: SunIcon,
  clock: ClockIcon,
  gear: GearIcon,
  sparkle: SparkleIcon,
  ball: BallIcon,
  'arrow-left': ArrowLeftIcon,
  'arrow-right': ArrowRightIcon,
};

interface Props {
  name: IconName;
  /** Size for the pixel skin (multiples of 16). The pastel skin uses ~¾ of it. */
  size?: number;
  /** Size in the pastel skin when ~¾ of `size` is too small to read (gender, paw). */
  pastelSize?: number;
  className?: string;
  label?: string;
}

/** Skin-aware icon: pixel sprite in the pixel skin, soft SVG symbol in the pastel skin. */
export function Icon({ name, size = 32, pastelSize: pastel, className, label }: Props) {
  const { skin } = useSkin();
  if (skin === 'pixel') {
    return <PixelIcon name={name} size={size} className={className} label={label} />;
  }
  const pastelSize = pastel ?? Math.max(14, Math.round(size * 0.72));
  const Line = PASTEL_LINE_ICONS[name];
  if (Line) {
    return (
      <Line
        width={pastelSize}
        height={pastelSize}
        className={className}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      />
    );
  }
  return (
    <CuteIcon name={name as CuteIconName} size={pastelSize} className={className} label={label} />
  );
}
