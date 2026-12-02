import type { ComponentProps } from 'react';
import { useSkin } from '@/theme/useSkin';
import { DailyHeroPastel } from './DailyHeroPastel';
import { DailyHeroPixel } from './DailyHeroPixel';

/** The daily reveal card for the active skin (each skin has its own layout). */
export function DailyHero(props: ComponentProps<typeof DailyHeroPixel>) {
  const { skin } = useSkin();
  return skin === 'pixel' ? <DailyHeroPixel {...props} /> : <DailyHeroPastel {...props} />;
}
