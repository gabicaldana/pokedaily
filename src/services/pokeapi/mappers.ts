import {
  isPokemonType,
  type EvolutionCondition,
  type EvolutionNode,
  type GameEntry,
  type LocalizedText,
  type Pokemon,
  type Species,
  type StatName,
} from '@/domain/models';
import { cleanFlavorText, formatPokemonName } from '@/lib/format';
import { idFromUrl } from './client';
import type {
  ApiChainLink,
  ApiEvolutionChain,
  ApiEvolutionDetail,
  ApiNamedResource,
  ApiPokemon,
  ApiPokemonSpecies,
} from './types';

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
    animatedUrl:
      api.sprites.versions?.['generation-v']?.['black-white']?.animated?.front_default ??
      api.sprites.other?.showdown?.front_default ??
      null,
    stats: api.stats
      .filter((s): s is typeof s & { stat: { name: StatName } } =>
        (STAT_NAMES as readonly string[]).includes(s.stat.name),
      )
      .map((s) => ({ name: s.stat.name, base: s.base_stat })),
    abilities: [...api.abilities]
      .sort((a, b) => a.slot - b.slot)
      .map((a) => ({ name: a.ability.name, hidden: a.is_hidden })),
    baseExperience: api.base_experience,
    learnset: api.moves.flatMap((m) =>
      m.version_group_details.map((d) => ({
        move: m.move.name,
        versionGroup: d.version_group.name,
        method: d.move_learn_method.name,
        level: d.level_learned_at,
      })),
    ),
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
    gameEntries: mapGameEntries(api.flavor_text_entries),
  };
}

/**
 * One Pokédex text per game version: PT when the API has it, otherwise English.
 * (No main-series game has Brazilian Portuguese text yet.)
 */
export function mapGameEntries(entries: ApiPokemonSpecies['flavor_text_entries']): GameEntry[] {
  const byVersion = new Map<string, GameEntry>();
  for (const [apiCode, lang] of LANGUAGE_PREFERENCE) {
    for (const e of entries) {
      if (e.language.name !== apiCode || byVersion.has(e.version.name)) continue;
      byVersion.set(e.version.name, {
        version: e.version.name,
        text: cleanFlavorText(e.flavor_text),
        lang,
      });
    }
  }
  return [...byVersion.values()];
}

const nameOf = (r: ApiNamedResource | null | undefined) => r?.name ?? null;

function mapCondition(d: ApiEvolutionDetail): EvolutionCondition {
  return {
    trigger: d.trigger.name,
    minLevel: d.min_level,
    item: nameOf(d.item),
    heldItem: nameOf(d.held_item),
    knownMove: nameOf(d.known_move),
    knownMoveType: nameOf(d.known_move_type),
    minHappiness: d.min_happiness,
    minAffection: d.min_affection,
    minBeauty: d.min_beauty,
    timeOfDay: d.time_of_day,
    gender: d.gender,
    location: nameOf(d.location),
    needsRain: d.needs_overworld_rain,
    upsideDown: d.turn_upside_down,
    partySpecies: nameOf(d.party_species),
    partyType: nameOf(d.party_type),
    tradeSpecies: nameOf(d.trade_species),
    relativeStats: d.relative_physical_stats,
    usedMove: nameOf(d.used_move),
    minMoveCount: d.min_move_count ?? null,
    minSteps: d.min_steps ?? null,
    minDamageTaken: d.min_damage_taken ?? null,
    nearSpecialRock: d.near_special_rock ?? false,
    needsMultiplayer: d.needs_multiplayer ?? false,
  };
}

function mapLink(link: ApiChainLink): EvolutionNode {
  // Newer API data lists one detail per game; "is_default" marks the current method.
  const defaults = link.evolution_details.filter((d) => d.is_default);
  const details = defaults.length ? defaults : link.evolution_details;
  return {
    speciesId: idFromUrl(link.species.url) ?? 0,
    name: link.species.name,
    conditions: details.map(mapCondition),
    children: link.evolves_to.map(mapLink),
  };
}

export function mapEvolutionChain(api: ApiEvolutionChain): EvolutionNode {
  return mapLink(api.chain);
}
