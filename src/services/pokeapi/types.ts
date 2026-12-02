/** Raw PokéAPI response shapes (only the fields we use). */

export interface ApiNamedResource {
  name: string;
  url: string;
}

export interface ApiPokemon {
  id: number;
  name: string;
  height: number;
  weight: number;
  base_experience: number | null;
  types: { slot: number; type: ApiNamedResource }[];
  stats: { base_stat: number; stat: ApiNamedResource }[];
  abilities: { is_hidden: boolean; slot: number; ability: ApiNamedResource }[];
  sprites: {
    front_default: string | null;
    other?: {
      'official-artwork'?: { front_default: string | null };
    };
  };
}

export interface ApiPokemonSpecies {
  id: number;
  name: string;
  capture_rate: number;
  base_happiness: number | null;
  hatch_counter: number | null;
  gender_rate: number;
  is_baby: boolean;
  is_legendary: boolean;
  is_mythical: boolean;
  color: ApiNamedResource;
  shape: ApiNamedResource | null;
  habitat: ApiNamedResource | null;
  generation: ApiNamedResource;
  growth_rate: ApiNamedResource;
  egg_groups: ApiNamedResource[];
  evolves_from_species: ApiNamedResource | null;
  evolution_chain: { url: string } | null;
  genera: { genus: string; language: ApiNamedResource }[];
  flavor_text_entries: {
    flavor_text: string;
    language: ApiNamedResource;
    version: ApiNamedResource;
  }[];
}
