import { useQuery } from '@tanstack/react-query';
import { getEvolutionChain, getPokemon, getSpecies } from '@/services/pokeapi/endpoints';
import { loadTerms } from '@/services/i18n/terms';

const ONE_DAY = 24 * 60 * 60 * 1000;

export const pokemonKeys = {
  pokemon: (id: number) => ['pokemon', id] as const,
  species: (id: number) => ['species', id] as const,
  evolution: (id: number) => ['evolution-chain', id] as const,
  terms: ['terms'] as const,
};

export function usePokemon(id: number | undefined) {
  return useQuery({
    queryKey: pokemonKeys.pokemon(id ?? 0),
    queryFn: ({ signal }) => getPokemon(id!, signal),
    enabled: id !== undefined,
    staleTime: ONE_DAY,
  });
}

export function useSpecies(id: number | undefined) {
  return useQuery({
    queryKey: pokemonKeys.species(id ?? 0),
    queryFn: ({ signal }) => getSpecies(id!, signal),
    enabled: id !== undefined,
    staleTime: ONE_DAY,
  });
}

export function useEvolutionChain(id: number | null | undefined) {
  return useQuery({
    queryKey: pokemonKeys.evolution(id ?? 0),
    queryFn: ({ signal }) => getEvolutionChain(id!, signal),
    enabled: id != null,
    staleTime: ONE_DAY,
  });
}

/** Static move/ability/item names and data (bundled JSON, loaded on demand). */
export function useTerms() {
  return useQuery({ queryKey: pokemonKeys.terms, queryFn: loadTerms, staleTime: Infinity });
}
