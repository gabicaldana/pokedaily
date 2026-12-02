import type { Pokemon, Species } from '@/domain/models';
import { localizeSpecies } from '@/services/i18n/speciesTranslations';
import { fetchJson } from './client';
import { mapPokemon, mapSpecies } from './mappers';
import type { ApiPokemon, ApiPokemonSpecies } from './types';

export async function getPokemon(id: number, signal?: AbortSignal): Promise<Pokemon> {
  return mapPokemon(await fetchJson<ApiPokemon>(`/pokemon/${id}`, signal));
}

export async function getSpecies(id: number, signal?: AbortSignal): Promise<Species> {
  const species = mapSpecies(await fetchJson<ApiPokemonSpecies>(`/pokemon-species/${id}`, signal));
  return localizeSpecies(species);
}
