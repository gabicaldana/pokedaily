import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './dex.pastel.module.css';
import pixelStyles from './dex.pixel.module.css';

/** Shared stylesheet for the Pokédex screen and collection controls (both skins). */
export const useDexStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
