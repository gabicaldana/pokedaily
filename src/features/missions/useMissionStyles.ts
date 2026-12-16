import { useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './missions.pastel.module.css';
import pixelStyles from './missions.pixel.module.css';

export const useMissionStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
