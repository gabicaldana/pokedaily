import type { PokemonType } from './models';

/**
 * Colours for the type-themed capture balls: a three-step ramp (highlight, base, shadow)
 * for the top half. Stronger than TYPE_COLORS so the ball reads as a solid object.
 */
export const BALL_COLORS: Record<PokemonType, { light: string; base: string; dark: string }> = {
  normal: { light: '#ece5cf', base: '#b9ad8c', dark: '#766a50' },
  fire: { light: '#ffb37a', base: '#f0642e', dark: '#a3361a' },
  water: { light: '#94c9ff', base: '#3d86e0', dark: '#234f8f' },
  electric: { light: '#ffe680', base: '#f2c218', dark: '#9e780a' },
  grass: { light: '#a9e18b', base: '#4caf50', dark: '#2a6e2e' },
  ice: { light: '#c8f2f4', base: '#62c4d0', dark: '#2b7883' },
  fighting: { light: '#f29a8f', base: '#c9443a', dark: '#822520' },
  poison: { light: '#dba6ee', base: '#9c4fc0', dark: '#5c2878' },
  ground: { light: '#eed29c', base: '#c99a4b', dark: '#7b5822' },
  flying: { light: '#cbd4ff', base: '#8496ea', dark: '#46529f' },
  psychic: { light: '#ffabcb', base: '#ec5a8f', dark: '#962352' },
  bug: { light: '#d6ea8c', base: '#9cba2c', dark: '#5a6c12' },
  rock: { light: '#e2d1a0', base: '#b09b5c', dark: '#68572a' },
  ghost: { light: '#bcb0e8', base: '#6e5cb6', dark: '#3b2f77' },
  dragon: { light: '#b6a9ff', base: '#6a4ee0', dark: '#37238d' },
  dark: { light: '#ab998e', base: '#5c4a40', dark: '#2b221e' },
  steel: { light: '#e2e8f1', base: '#9aa8bc', dark: '#56627b' },
  fairy: { light: '#ffc9e8', base: '#f08ac4', dark: '#a1477c' },
};
