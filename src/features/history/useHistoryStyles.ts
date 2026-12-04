import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './history.pastel.module.css';
import pixelStyles from './history.pixel.module.css';

/** Shared stylesheet for the History screen (both skins). */
export const useHistoryStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
