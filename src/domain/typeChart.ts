import { POKEMON_TYPES, type PokemonType } from './models';

type Row = Partial<Record<PokemonType, number>>;

/**
 * Attacking type → defending type multipliers (Gen VI+ chart). Omitted pairs are ×1.
 * Static on purpose: it never changes and saves 18 requests to /type.
 */
const CHART: Record<PokemonType, Row> = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: {
    fire: 0.5,
    water: 2,
    grass: 0.5,
    poison: 0.5,
    ground: 2,
    flying: 0.5,
    bug: 0.5,
    rock: 2,
    dragon: 0.5,
    steel: 0.5,
  },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: {
    normal: 2,
    ice: 2,
    poison: 0.5,
    flying: 0.5,
    psychic: 0.5,
    bug: 0.5,
    rock: 2,
    ghost: 0,
    dark: 2,
    steel: 2,
    fairy: 0.5,
  },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: {
    fire: 0.5,
    grass: 2,
    fighting: 0.5,
    poison: 0.5,
    flying: 0.5,
    psychic: 2,
    ghost: 0.5,
    dark: 2,
    steel: 0.5,
    fairy: 0.5,
  },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

export function attackMultiplier(attack: PokemonType, defenders: readonly PokemonType[]): number {
  return defenders.reduce((m, d) => m * (CHART[attack][d] ?? 1), 1);
}

export interface Matchups {
  /** ×4 and ×2, strongest first. */
  weak: { type: PokemonType; multiplier: number }[];
  /** ×½ and ×¼. */
  resist: { type: PokemonType; multiplier: number }[];
  immune: PokemonType[];
}

/** How much damage each attacking type deals to a Pokémon with these types. */
export function defensiveMatchups(types: readonly PokemonType[]): Matchups {
  const result: Matchups = { weak: [], resist: [], immune: [] };
  for (const attack of POKEMON_TYPES) {
    const multiplier = attackMultiplier(attack, types);
    if (multiplier === 0) result.immune.push(attack);
    else if (multiplier > 1) result.weak.push({ type: attack, multiplier });
    else if (multiplier < 1) result.resist.push({ type: attack, multiplier });
  }
  result.weak.sort((a, b) => b.multiplier - a.multiplier);
  result.resist.sort((a, b) => a.multiplier - b.multiplier);
  return result;
}
