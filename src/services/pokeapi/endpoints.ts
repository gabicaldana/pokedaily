import type { EvolutionNode, Pokemon, Species } from '@/domain/models';
import { localizeSpecies } from '@/services/i18n/speciesTranslations';
import { localizeGameEntries } from '@/services/i18n/dexTranslations';
import { fetchJson } from './client';
import { mapEvolutionChain, mapPokemon, mapSpecies } from './mappers';
import type { ApiEvolutionChain, ApiPokemon, ApiPokemonSpecies } from './types';

export async function getPokemon(id: number, signal?: AbortSignal): Promise<Pokemon> {
  return mapPokemon(await fetchJson<ApiPokemon>(`/pokemon/${id}`, signal));
}

export async function getSpecies(id: number, signal?: AbortSignal): Promise<Species> {
  const species = mapSpecies(await fetchJson<ApiPokemonSpecies>(`/pokemon-species/${id}`, signal));
  const [localized, gameEntries] = await Promise.all([
    localizeSpecies(species),
    localizeGameEntries(species.id, species.gameEntries),
  ]);
  return { ...localized, gameEntries };
}

export async function getEvolutionChain(id: number, signal?: AbortSignal): Promise<EvolutionNode> {
  return mapEvolutionChain(await fetchJson<ApiEvolutionChain>(`/evolution-chain/${id}`, signal));
}
