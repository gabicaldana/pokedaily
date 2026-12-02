import type { PokemonType } from './models';

/** Pastel interpretations of the classic type colors: soft background, readable ink, glow. */
export const TYPE_COLORS: Record<PokemonType, { bg: string; ink: string; glow: string }> = {
  normal: { bg: '#ECE7DC', ink: '#625846', glow: '#D9D2C2' },
  fire: { bg: '#FFD9C2', ink: '#9A3D15', glow: '#FFB48A' },
  water: { bg: '#CFE4FF', ink: '#25579A', glow: '#9FC6FA' },
  electric: { bg: '#FFF0B3', ink: '#755A00', glow: '#FFE066' },
  grass: { bg: '#D4F2CC', ink: '#2A6E2E', glow: '#A6E09A' },
  ice: { bg: '#D6F5F5', ink: '#22707A', glow: '#A8E6E8' },
  fighting: { bg: '#F7CFCB', ink: '#912A23', glow: '#EDA39B' },
  poison: { bg: '#EBD3F2', ink: '#702A85', glow: '#D6A6E6' },
  ground: { bg: '#F2E2C4', ink: '#6E4E1C', glow: '#E5C88F' },
  flying: { bg: '#DEE3FF', ink: '#3F4A9C', glow: '#BCC6FA' },
  psychic: { bg: '#FFD3E3', ink: '#9A2453', glow: '#FFA8C8' },
  bug: { bg: '#E6F2C2', ink: '#4F6610', glow: '#CDE38A' },
  rock: { bg: '#EDE3CC', ink: '#625024', glow: '#D9C796' },
  ghost: { bg: '#DCD6F2', ink: '#463985', glow: '#B9ADE6' },
  dragon: { bg: '#D9D3FF', ink: '#402BA6', glow: '#B3A6FF' },
  dark: { bg: '#DDD6D2', ink: '#433731', glow: '#BFB2AA' },
  steel: { bg: '#E0E6EE', ink: '#425066', glow: '#C2CDDB' },
  fairy: { bg: '#FFDDF0', ink: '#963370', glow: '#FFB8DF' },
};
