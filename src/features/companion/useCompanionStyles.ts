import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './companion.pastel.module.css';
import pixelStyles from './companion.pixel.module.css';

/** Shared stylesheet for the companion card, strip and picker (both skins). */
export const useCompanionStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
