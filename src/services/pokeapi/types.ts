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
  moves: {
    move: ApiNamedResource;
    version_group_details: {
      level_learned_at: number;
      version_group: ApiNamedResource;
      move_learn_method: ApiNamedResource;
    }[];
  }[];
  sprites: {
    front_default: string | null;
    other?: {
      'official-artwork'?: { front_default: string | null };
      showdown?: { front_default: string | null };
    };
    versions?: {
      'generation-v'?: {
        'black-white'?: { animated?: { front_default: string | null } };
      };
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

export interface ApiEvolutionDetail {
  trigger: ApiNamedResource;
  min_level: number | null;
  item: ApiNamedResource | null;
  held_item: ApiNamedResource | null;
  known_move: ApiNamedResource | null;
  known_move_type: ApiNamedResource | null;
  min_happiness: number | null;
  min_affection: number | null;
  min_beauty: number | null;
  time_of_day: string;
  gender: number | null;
  location: ApiNamedResource | null;
  needs_overworld_rain: boolean;
  turn_upside_down: boolean;
  party_species: ApiNamedResource | null;
  party_type: ApiNamedResource | null;
  trade_species: ApiNamedResource | null;
  relative_physical_stats: number | null;
  is_default?: boolean;
  used_move?: ApiNamedResource | null;
  min_move_count?: number | null;
  min_steps?: number | null;
  min_damage_taken?: number | null;
  near_special_rock?: boolean;
  needs_multiplayer?: boolean;
}

export interface ApiChainLink {
  species: ApiNamedResource;
  evolution_details: ApiEvolutionDetail[];
  evolves_to: ApiChainLink[];
}

export interface ApiEvolutionChain {
  id: number;
  chain: ApiChainLink;
}
