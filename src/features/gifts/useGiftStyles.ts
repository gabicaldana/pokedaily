import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './gifts.pastel.module.css';
import pixelStyles from './gifts.pixel.module.css';

/** Stylesheet for the gift code field, offers and the moderator panel (both skins). */
export const useGiftStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
