import {
  isPokemonType,
  type LocalizedText,
  type Pokemon,
  type Species,
  type StatName,
} from '@/domain/models';
import { cleanFlavorText, formatPokemonName } from '@/lib/format';
import { idFromUrl } from './client';
import type { ApiNamedResource, ApiPokemon, ApiPokemonSpecies } from './types';

const STAT_NAMES: readonly StatName[] = [
  'hp',
  'attack',
  'defense',
  'special-attack',
  'special-defense',
  'speed',
];

/** Language preference order: PokéAPI language code → BCP-47 tag. */
const LANGUAGE_PREFERENCE: readonly [string, string][] = [
  ['pt-br', 'pt-BR'],
  ['pt', 'pt'],
  ['en', 'en'],
];

const ROMAN: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
};

/**
 * Picks the best entry by language preference. Within a language, the LAST entry wins,
 * since PokéAPI lists flavor texts from oldest to newest game.
 */
export function pickLocalized<T extends { language: ApiNamedResource }>(
  entries: readonly T[],
  getText: (entry: T) => string,
): LocalizedText | null {
  for (const [apiCode, lang] of LANGUAGE_PREFERENCE) {
    const matches = entries.filter((e) => e.language.name === apiCode);
    const last = matches[matches.length - 1];
    if (last) return { text: getText(last), lang };
  }
  return null;
}

export function mapPokemon(api: ApiPokemon): Pokemon {
  return {
    id: api.id,
    name: api.name,
    displayName: formatPokemonName(api.name),
    types: [...api.types]
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.type.name)
      .filter(isPokemonType),
    heightDm: api.height,
    weightHg: api.weight,
    artworkUrl: api.sprites.other?.['official-artwork']?.front_default ?? null,
    spriteUrl: api.sprites.front_default,
    stats: api.stats
      .filter((s): s is typeof s & { stat: { name: StatName } } =>
        (STAT_NAMES as readonly string[]).includes(s.stat.name),
      )
      .map((s) => ({ name: s.stat.name, base: s.base_stat })),
    abilities: [...api.abilities]
      .sort((a, b) => a.slot - b.slot)
      .map((a) => ({ name: a.ability.name, hidden: a.is_hidden })),
    baseExperience: api.base_experience,
  };
}

export function mapSpecies(api: ApiPokemonSpecies): Species {
  const genRoman = api.generation.name.replace('generation-', '');
  return {
    id: api.id,
    name: api.name,
    category: pickLocalized(api.genera, (g) => g.genus),
    flavorText: pickLocalized(api.flavor_text_entries, (f) => cleanFlavorText(f.flavor_text)),
    captureRate: api.capture_rate,
    legendary: api.is_legendary,
    mythical: api.is_mythical,
    baby: api.is_baby,
    generation: ROMAN[genRoman] ?? 0,
    habitat: api.habitat?.name ?? null,
    color: api.color.name,
    shape: api.shape?.name ?? null,
    genderRate: api.gender_rate,
    eggGroups: api.egg_groups.map((g) => g.name),
    baseHappiness: api.base_happiness,
    hatchCounter: api.hatch_counter,
    growthRate: api.growth_rate.name,
    evolutionChainId: api.evolution_chain ? idFromUrl(api.evolution_chain.url) : null,
    evolvesFrom: api.evolves_from_species?.name ?? null,
  };
}
