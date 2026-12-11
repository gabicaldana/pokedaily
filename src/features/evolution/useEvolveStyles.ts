import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './evolve.pastel.module.css';
import pixelStyles from './evolve.pixel.module.css';

/** Shared stylesheet for the Evolve screen and its confirmation (both skins). */
export const useEvolveStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
