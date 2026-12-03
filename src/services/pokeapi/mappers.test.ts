import { describe, expect, it } from 'vitest';
import { mapEvolutionChain, mapPokemon, mapSpecies, pickLocalized } from './mappers';
import type { ApiEvolutionDetail, ApiPokemon, ApiPokemonSpecies } from './types';

const lang = (name: string) => ({ name, url: '' });
const res = (name: string, url = '') => ({ name, url });

describe('pickLocalized', () => {
  it('prefers pt-br, then pt, then en — and the latest entry within a language', () => {
    const entries = [
      { t: 'old en', language: lang('en') },
      { t: 'new en', language: lang('en') },
      { t: 'ja', language: lang('ja') },
    ];
    expect(pickLocalized(entries, (e) => e.t)).toEqual({ text: 'new en', lang: 'en' });
    expect(pickLocalized([...entries, { t: 'pt', language: lang('pt-br') }], (e) => e.t)).toEqual({
      text: 'pt',
      lang: 'pt-BR',
    });
    expect(pickLocalized([{ t: 'ja', language: lang('ja') }], (e) => e.t)).toBeNull();
  });
});

describe('mapPokemon', () => {
  it('maps the fields the app uses', () => {
    const api: ApiPokemon = {
      id: 122,
      name: 'mr-mime',
      height: 13,
      weight: 545,
      base_experience: 161,
      types: [
        { slot: 2, type: res('fairy') },
        { slot: 1, type: res('psychic') },
      ],
      stats: [{ base_stat: 40, stat: res('hp') }],
      abilities: [{ is_hidden: true, slot: 3, ability: res('technician') }],
      moves: [
        {
          move: res('confusion'),
          version_group_details: [
            {
              level_learned_at: 7,
              version_group: res('red-blue'),
              move_learn_method: res('level-up'),
            },
          ],
        },
      ],
      sprites: {
        front_default: 's.png',
        other: { 'official-artwork': { front_default: 'a.png' } },
      },
    };
    const p = mapPokemon(api);
    expect(p.displayName).toBe('Mr. Mime');
    expect(p.types).toEqual(['psychic', 'fairy']);
    expect(p.artworkUrl).toBe('a.png');
    expect(p.stats).toEqual([{ name: 'hp', base: 40 }]);
    expect(p.learnset).toEqual([
      { move: 'confusion', versionGroup: 'red-blue', method: 'level-up', level: 7 },
    ]);
  });
});

describe('mapSpecies', () => {
  it('cleans flavor text and extracts the evolution chain id', () => {
    const api: ApiPokemonSpecies = {
      id: 25,
      name: 'pikachu',
      capture_rate: 190,
      base_happiness: 50,
      hatch_counter: 10,
      gender_rate: 4,
      is_baby: false,
      is_legendary: false,
      is_mythical: false,
      color: res('yellow'),
      shape: res('quadruped'),
      habitat: res('forest'),
      generation: res('generation-i'),
      growth_rate: res('medium'),
      egg_groups: [res('ground'), res('fairy')],
      evolves_from_species: res('pichu'),
      evolution_chain: { url: 'https://pokeapi.co/api/v2/evolution-chain/10/' },
      genera: [{ genus: 'Mouse Pokémon', language: lang('en') }],
      flavor_text_entries: [
        {
          flavor_text: 'When several of\nthese POKéMON\fgather...',
          language: lang('en'),
          version: res('red'),
        },
      ],
    };
    const s = mapSpecies(api);
    expect(s.flavorText).toEqual({ text: 'When several of these Pokémon gather...', lang: 'en' });
    expect(s.evolutionChainId).toBe(10);
    expect(s.generation).toBe(1);
    expect(s.category?.text).toBe('Mouse Pokémon');
    expect(s.gameEntries).toEqual([
      { version: 'red', text: 'When several of these Pokémon gather...', lang: 'en' },
    ]);
  });
});

describe('mapEvolutionChain', () => {
  it('keeps the default method per stage', () => {
    const detail = (over: Partial<ApiEvolutionDetail>): ApiEvolutionDetail => ({
      trigger: res('level-up'),
      min_level: null,
      item: null,
      held_item: null,
      known_move: null,
      known_move_type: null,
      min_happiness: null,
      min_affection: null,
      min_beauty: null,
      time_of_day: '',
      gender: null,
      location: null,
      needs_overworld_rain: false,
      turn_upside_down: false,
      party_species: null,
      party_type: null,
      trade_species: null,
      relative_physical_stats: null,
      ...over,
    });
    const node = mapEvolutionChain({
      id: 67,
      chain: {
        species: res('eevee', 'https://pokeapi.co/api/v2/pokemon-species/133/'),
        evolution_details: [],
        evolves_to: [
          {
            species: res('leafeon', 'https://pokeapi.co/api/v2/pokemon-species/470/'),
            evolution_details: [
              detail({ location: res('eterna-forest'), is_default: false }),
              detail({ trigger: res('use-item'), item: res('leaf-stone'), is_default: true }),
            ],
            evolves_to: [],
          },
        ],
      },
    });
    expect(node.speciesId).toBe(133);
    const leafeon = node.children[0]!;
    expect(leafeon.speciesId).toBe(470);
    expect(leafeon.conditions).toHaveLength(1);
    expect(leafeon.conditions[0]?.item).toBe('leaf-stone');
  });
});
