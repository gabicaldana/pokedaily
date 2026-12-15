import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './shop.pastel.module.css';
import pixelStyles from './shop.pixel.module.css';

export const useShopStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
