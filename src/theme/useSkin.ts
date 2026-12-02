import { useContext } from 'react';
import { SkinContext, type Skin, type SkinContextValue } from './skins';

export function useSkin(): SkinContextValue {
  const ctx = useContext(SkinContext);
  if (!ctx) throw new Error('useSkin must be used inside <SkinProvider>');
  return ctx;
}

/** Picks the CSS Module for the active skin (both modules expose the same class names). */
export function useSkinStyles<T>(modules: Record<Skin, T>): T {
  return modules[useSkin().skin];
}
