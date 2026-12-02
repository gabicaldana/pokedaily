import type { ComponentProps } from 'react';
import { useSkin } from '@/theme/useSkin';
import { CuriosityListPastel, FlavorTextCardPastel, QuickFactsPastel } from './InfoCardsPastel';
import { CuriosityListPixel, FlavorTextCardPixel, QuickFactsPixel } from './InfoCardsPixel';

/* Skin switchers: each skin lays these cards out differently. */

export function QuickFacts(props: ComponentProps<typeof QuickFactsPixel>) {
  const { skin } = useSkin();
  return skin === 'pixel' ? <QuickFactsPixel {...props} /> : <QuickFactsPastel {...props} />;
}

export function FlavorTextCard(props: ComponentProps<typeof FlavorTextCardPixel>) {
  const { skin } = useSkin();
  return skin === 'pixel' ? (
    <FlavorTextCardPixel {...props} />
  ) : (
    <FlavorTextCardPastel {...props} />
  );
}

export function CuriosityList(props: ComponentProps<typeof CuriosityListPixel>) {
  const { skin } = useSkin();
  return skin === 'pixel' ? <CuriosityListPixel {...props} /> : <CuriosityListPastel {...props} />;
}
