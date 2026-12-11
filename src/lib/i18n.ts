import type { TimeOfDay } from '@/domain/evolutionRules';
import type { Gender, PokemonType, StatName } from '@/domain/models';
import type { RarityTier } from '@/domain/rarity';

export const TYPE_LABELS: Record<PokemonType, string> = {
  normal: 'Normal',
  fire: 'Fogo',
  water: 'Água',
  electric: 'Elétrico',
  grass: 'Planta',
  ice: 'Gelo',
  fighting: 'Lutador',
  poison: 'Venenoso',
  ground: 'Terrestre',
  flying: 'Voador',
  psychic: 'Psíquico',
  bug: 'Inseto',
  rock: 'Pedra',
  ghost: 'Fantasma',
  dragon: 'Dragão',
  dark: 'Sombrio',
  steel: 'Aço',
  fairy: 'Fada',
};

export const STAT_LABELS: Record<StatName, string> = {
  hp: 'PS', // Pontos de Saúde, as in Pokémon GO
  attack: 'Ataque',
  defense: 'Defesa',
  'special-attack': 'Atq. Especial',
  'special-defense': 'Def. Especial',
  speed: 'Velocidade',
};

export const RARITY_LABELS: Record<RarityTier, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Raro',
  'very-rare': 'Muito raro',
  legendary: 'Lendário',
  mythical: 'Mítico',
};

export const HABITAT_LABELS: Record<string, string> = {
  cave: 'cavernas',
  forest: 'florestas',
  grassland: 'campos e pradarias',
  mountain: 'montanhas',
  rare: 'lugares raros e misteriosos',
  'rough-terrain': 'terrenos acidentados',
  sea: 'mares',
  urban: 'cidades',
  'waters-edge': 'margens de rios e lagos',
};

export const COLOR_LABELS: Record<string, string> = {
  black: 'preto',
  blue: 'azul',
  brown: 'marrom',
  gray: 'cinza',
  green: 'verde',
  pink: 'rosa',
  purple: 'roxo',
  red: 'vermelho',
  white: 'branco',
  yellow: 'amarelo',
};

export const EGG_GROUP_LABELS: Record<string, string> = {
  monster: 'Monstro',
  water1: 'Água 1',
  water2: 'Água 2',
  water3: 'Água 3',
  bug: 'Inseto',
  flying: 'Voador',
  ground: 'Campo',
  fairy: 'Fada',
  plant: 'Planta',
  humanshape: 'Humanoide',
  mineral: 'Mineral',
  indeterminate: 'Amorfo',
  ditto: 'Ditto',
  dragon: 'Dragão',
  'no-eggs': 'Desconhecido',
};

export const GROWTH_RATE_LABELS: Record<string, string> = {
  slow: 'lento',
  medium: 'médio',
  fast: 'rápido',
  'medium-slow': 'médio-lento',
  'slow-then-very-fast': 'errático',
  'fast-then-very-slow': 'flutuante',
};

export const GENDER_LABELS: Record<Gender, string> = { male: 'Macho', female: 'Fêmea' };

/** Times of day for evolutions, by the device's clock (see domain/evolutionRules). */
export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  day: 'De dia (6h às 18h)',
  night: 'À noite (18h às 6h)',
  dusk: 'Ao entardecer (17h às 19h)',
};

export const bondDaysLabel = (days: number) =>
  days === 1 ? '1 dia de convivência' : `${days} dias de convivência`;

/** "1 item", "3 itens": every unit counts, not just the kinds. */
export const itemCountLabel = (n: number) => (n === 1 ? '1 item' : `${n} itens`);
