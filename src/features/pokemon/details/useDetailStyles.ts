import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './details.pastel.module.css';
import pixelStyles from './details.pixel.module.css';

/** Shared stylesheet for the Stage 5 detail sections (same class names in both skins). */
export const useDetailStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
