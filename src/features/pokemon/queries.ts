import { useQuery } from '@tanstack/react-query';
import { getPokemon, getSpecies } from '@/services/pokeapi/endpoints';

const ONE_DAY = 24 * 60 * 60 * 1000;

export const pokemonKeys = {
  pokemon: (id: number) => ['pokemon', id] as const,
  species: (id: number) => ['species', id] as const,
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
