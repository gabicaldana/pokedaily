import { useSkin } from '@/theme/useSkin';
import { Logo as LogoPastel } from './LogoPastel';
import { Logo as LogoPixel } from './LogoPixel';

/** App logo for the active skin: pixel Poké Ball or the original sprout mark. */
export function Logo() {
  const { skin } = useSkin();
  return skin === 'pixel' ? <LogoPixel /> : <LogoPastel />;
}
