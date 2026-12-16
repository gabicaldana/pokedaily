import { hashString, mulberry32 } from '@/lib/random';
import { isPokemonType, type PokemonType } from './models';

/** Chance that capturing the Pokémon of the day also gives an evolution item. */
export const ITEM_DROP_CHANCE = 0.3;

/**
 * Items each type can bring. A capture draws from the items of all the Pokémon's types,
 * so every item an evolution needs comes from a type related to who uses it. When an
 * evolution accepts any of several items (Milcery's sweets, Sinistea's pots), only one
 * of them drops, to keep the pools small.
 */
export const ITEMS_BY_TYPE: Record<PokemonType, readonly string[]> = {
  normal: ['moon-stone', 'oval-stone', 'up-grade'],
  fire: ['fire-stone', 'magmarizer', 'auspicious-armor'],
  water: ['water-stone', 'kings-rock', 'deep-sea-tooth', 'deep-sea-scale', 'prism-scale'],
  electric: ['thunder-stone', 'electirizer'],
  grass: ['leaf-stone', 'sun-stone', 'sweet-apple', 'tart-apple', 'syrupy-apple'],
  ice: ['ice-stone'],
  fighting: ['scroll-of-darkness'],
  poison: ['moon-stone', 'dubious-disc'],
  ground: ['peat-block', 'protector'],
  flying: ['razor-fang'],
  psychic: ['dawn-stone'],
  bug: ['metal-coat', 'black-augurite'],
  rock: ['black-augurite', 'protector'],
  ghost: ['dusk-stone', 'reaper-cloth', 'cracked-pot', 'unremarkable-teacup', 'malicious-armor'],
  dragon: ['dragon-scale', 'metal-alloy'],
  dark: ['dusk-stone', 'razor-claw'],
  steel: ['metal-coat', 'metal-alloy'],
  fairy: ['shiny-stone', 'sachet', 'whipped-dream', 'strawberry-sweet'],
};

/** Every item that can drop, in a stable order. */
export const DROPPABLE_ITEMS: readonly string[] = [
  ...new Set(Object.values(ITEMS_BY_TYPE).flat()),
].sort();

export function itemPool(types: readonly string[]): string[] {
  return [...new Set(types.filter(isPokemonType).flatMap((t) => ITEMS_BY_TYPE[t]))];
}

/**
 * The item (or none) that comes with capturing the Pokémon of one history entry, given by
 * its draw key (the day, or the day and order of an extra reveal: domain/extraDraws).
 * Deterministic per user and entry, so capturing again (or restoring a backup) never
 * gives another one.
 */
export function rollItemDrop(
  userId: string,
  drawKey: string,
  types: readonly string[],
  chance = ITEM_DROP_CHANCE,
): string | null {
  const rng = mulberry32(hashString(`${userId}:${drawKey}:item`));
  if (rng() >= chance) return null;
  const pool = itemPool(types);
  if (pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)] ?? null;
}
