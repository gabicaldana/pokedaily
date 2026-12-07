import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './settings.pastel.module.css';
import pixelStyles from './settings.pixel.module.css';

/** Shared stylesheet for the Settings screen (both skins). */
export const useSettingsStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
