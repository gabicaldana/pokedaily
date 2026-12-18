import { toDateKey } from '@/lib/date';
import { hashString, mulberry32, weightedPick } from '@/lib/random';
import type { Biome } from './habitat';
import { itemPool } from './items';
import type {
  CollectionEntry,
  Mission,
  MissionKey,
  MissionReward,
  SpeciesIndexEntry,
} from './models';
import { selectionWeight } from './rarity';

/**
 * Day missions (Stage 11.4): a captured Pokémon (never the companion) goes to a place that
 * suits one of its types and comes back 5 hours later with coins, maybe an item and, once
 * in a while, a new Pokémon that befriended it. One day mission out at a time, and each
 * Pokémon goes on one per day. What it brings is rolled when it is received and kept on
 * the mission.
 *
 * Night missions (Stage 11.5): one per night, sent from 20h to 4h, for Ghost and Dark
 * Pokémon and a few others that like the night (NOCTURNAL_SPECIES). They last 8 hours and
 * can be out together with a day mission. A night mission belongs to the night that began
 * at 20h (its dateKey is that evening's day) and always has order NIGHT_SLOT.
 */
export const DAY_MISSION_HOURS = 5;
export const NIGHT_MISSION_HOURS = 8;
/** Night missions are sent from NIGHT_STARTS_AT (inclusive) to NIGHT_ENDS_AT (exclusive). */
export const NIGHT_STARTS_AT = 20;
export const NIGHT_ENDS_AT = 4;
/** The order of a night mission: day missions are 1, 2, 3... */
export const NIGHT_SLOT = 0;
export const MISSION_COINS_MIN = 1;
export const MISSION_COINS_MAX = 3;
export const MISSION_ITEM_CHANCE = 0.3;
export const NIGHT_ITEM_CHANCE = 0.4;
export const MISSION_FRIEND_CHANCE = 0.05;

export type MissionPlaceId = Exclude<Biome, 'rare'>;

export interface MissionPlace {
  id: MissionPlaceId;
  name: string;
  /** "para a Floresta", "no Mar"... */
  to: string;
  at: string;
  types: readonly string[];
  /** What happened there, for the story; `{n}` is the Pokémon's name. */
  events: readonly string[];
  /** Species that may go there whatever their types (the night's list). */
  species?: ReadonlySet<number>;
  /** Items it can bring; by default those of its types (domain/items itemPool). */
  items?: readonly string[];
  itemChance?: number;
  hours: number;
}

export const MISSION_PLACES: readonly MissionPlace[] = [
  {
    id: 'grassland',
    name: 'Campo',
    to: 'para o Campo',
    at: 'no Campo',
    types: ['normal', 'grass', 'bug', 'fairy', 'flying'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} correu pelo capim alto até perder o fôlego.',
      '{n} seguiu o vento entre as flores.',
      '{n} achou uma trilha nova no meio do capim.',
    ],
  },
  {
    id: 'forest',
    name: 'Floresta',
    to: 'para a Floresta',
    at: 'na Floresta',
    types: ['grass', 'bug', 'poison', 'fairy'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} se embrenhou entre as árvores antigas.',
      '{n} ouviu um barulho atrás dos arbustos.',
      '{n} achou uma clareira cheia de cogumelos.',
    ],
  },
  {
    id: 'waters-edge',
    name: "Beira d'água",
    to: "para a Beira d'água",
    at: "na Beira d'água",
    types: ['water', 'grass', 'bug', 'normal'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} pulou de pedra em pedra no riacho.',
      '{n} viu algo brilhar na margem.',
      '{n} descansou à sombra, pertinho da água.',
    ],
  },
  {
    id: 'sea',
    name: 'Mar',
    to: 'para o Mar',
    at: 'no Mar',
    types: ['water'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} nadou até onde as ondas ficam calmas.',
      '{n} mergulhou atrás de um reflexo no fundo.',
      '{n} seguiu uma corrente morna.',
    ],
  },
  {
    id: 'snow',
    name: 'Neve',
    to: 'para a Neve',
    at: 'na Neve',
    types: ['ice'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} deixou pegadas na neve fofa.',
      '{n} escorregou por uma encosta gelada.',
      '{n} achou uma gruta de gelo.',
    ],
  },
  {
    id: 'mountain',
    name: 'Montanha',
    to: 'para a Montanha',
    at: 'na Montanha',
    types: ['rock', 'fighting', 'dragon', 'flying'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} subiu até o alto da montanha.',
      '{n} encontrou uma passagem entre as rochas.',
      '{n} viu as nuvens passarem lá de cima.',
    ],
  },
  {
    id: 'rough-terrain',
    name: 'Terreno acidentado',
    to: 'para o Terreno acidentado',
    at: 'no Terreno acidentado',
    types: ['ground', 'rock', 'fighting'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} atravessou as pedras soltas sem medo.',
      '{n} cavou perto de uma rocha estranha.',
      '{n} seguiu rastros na terra seca.',
    ],
  },
  {
    id: 'cave',
    name: 'Caverna',
    to: 'para a Caverna',
    at: 'na Caverna',
    types: ['rock', 'ground', 'poison', 'ghost'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} entrou no escuro da caverna.',
      '{n} ouviu um eco lá no fundo.',
      '{n} achou cristais nas paredes.',
    ],
  },
  {
    id: 'volcano',
    name: 'Vulcão',
    to: 'para o Vulcão',
    at: 'no Vulcão',
    types: ['fire', 'ground', 'rock', 'dragon'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} enfrentou o calor perto da lava.',
      '{n} achou uma pedra ainda quentinha.',
      '{n} viu fumaça sair da cratera.',
    ],
  },
  {
    id: 'urban',
    name: 'Cidade',
    to: 'para a Cidade',
    at: 'na Cidade',
    types: ['electric', 'steel', 'normal', 'psychic', 'dark'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} passeou pelas ruas movimentadas.',
      '{n} explorou um prédio abandonado.',
      '{n} seguiu as luzes de um letreiro.',
    ],
  },
  {
    id: 'sky',
    name: 'Céu',
    to: 'para o Céu',
    at: 'no Céu',
    types: ['flying', 'dragon', 'psychic'],
    hours: DAY_MISSION_HOURS,
    events: [
      '{n} voou acima das nuvens.',
      '{n} pegou carona numa corrente de vento.',
      '{n} viu a cidade inteira lá de cima.',
    ],
  },
];

/**
 * Species that like the night, besides every Ghost and Dark one, by their Pokédex entries
 * (active at night, glowing in the dark, full moons, dreams). Whole evolution lines, so
 * evolving never takes a Pokémon off the list.
 */
export const NOCTURNAL_SPECIES: ReadonlySet<number> = new Set([
  // Hoothoot, Noctowl; Zubat, Golbat, Crobat; Noibat, Noivern.
  163, 164, 41, 42, 169, 714, 715,
  // Cleffa, Clefairy, Clefable; Volbeat, Illumise.
  173, 35, 36, 313, 314,
  // Venonat, Venomoth; Cascoon, Dustox; Spinarak, Ariados.
  48, 49, 268, 269, 167, 168,
  // Lunatone; Morelull, Shiinotic; Munna, Musharna.
  337, 755, 756, 517, 518,
  // Meowth, Persian, Perrserker; Oddish, Gloom, Vileplume, Bellossom.
  52, 53, 863, 43, 44, 45, 182,
  // Lotad, Lombre, Ludicolo; Skitty, Delcatty; Ledyba, Ledian.
  270, 271, 272, 300, 301, 165, 166,
  // Burmy, Wormadam, Mothim; Rowlet, Dartrix, Decidueye; Wynaut, Wobbuffet.
  412, 413, 414, 722, 723, 724, 360, 202,
  // Staryu, Starmie; Chinchou, Lanturn; Kricketot, Kricketune; Finneon, Lumineon.
  120, 121, 170, 171, 401, 402, 456, 457,
]);

/** The night walk: where every night mission goes. */
export const NIGHT_PLACE: MissionPlace = {
  id: 'night',
  name: 'Passeio noturno',
  to: 'para o passeio noturno',
  at: 'no passeio noturno',
  types: ['ghost', 'dark'],
  species: NOCTURNAL_SPECIES,
  items: [
    'moon-stone',
    'dusk-stone',
    'reaper-cloth',
    'razor-claw',
    'razor-fang',
    'cracked-pot',
    'unremarkable-teacup',
    'malicious-armor',
  ],
  itemChance: NIGHT_ITEM_CHANCE,
  hours: NIGHT_MISSION_HOURS,
  events: [
    '{n} seguiu a luz da lua por uma trilha escura.',
    '{n} ouviu um pio vindo do alto das árvores.',
    '{n} viu vaga-lumes desenharem formas no céu.',
  ],
};

const PLACES_BY_ID = new Map<string, MissionPlace>(
  [...MISSION_PLACES, NIGHT_PLACE].map((p) => [p.id, p]),
);

export const missionPlace = (id: string): MissionPlace | undefined => PLACES_BY_ID.get(id);

export const isNightPlace = (place: Pick<MissionPlace, 'id'>) => place.id === NIGHT_PLACE.id;

export const isNightMission = (mission: Pick<Mission, 'place'>) => mission.place === NIGHT_PLACE.id;

/** A Pokémon can go to a place that has one of its types, or that lists its species. */
export const fitsPlace = (place: MissionPlace, types: readonly string[], pokemonId?: number) =>
  types.some((t) => place.types.includes(t)) ||
  (pokemonId !== undefined && !!place.species?.has(pokemonId));

/** Items a mission to `place` can bring. */
export const placeItems = (place: MissionPlace): readonly string[] =>
  place.items ?? itemPool(place.types);

/**
 * The night that `now` is in, as the key of the day it began on (from 20h to 4h), or null
 * outside those hours.
 */
export function nightKeyAt(now: Date): string | null {
  const hour = now.getHours();
  if (hour >= NIGHT_STARTS_AT) return toDateKey(now);
  if (hour >= NIGHT_ENDS_AT) return null;
  const evening = new Date(now);
  evening.setDate(evening.getDate() - 1);
  return toDateKey(evening);
}

export const missionKey = (m: MissionKey) => `${m.dateKey}#${m.slot}`;

export const sameMission = (a: MissionKey, b: MissionKey) =>
  a.dateKey === b.dateKey && a.slot === b.slot;

/** Missions in the order they were sent: by day, then by order in the day. */
export function sortMissions(missions: readonly Mission[]): Mission[] {
  return [...missions].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.slot - b.slot);
}

/** Day missions sent on `dateKey`, in their order. */
export function missionsOn(missions: readonly Mission[], dateKey: string): Mission[] {
  return missions
    .filter((m) => m.dateKey === dateKey && !isNightMission(m))
    .sort((a, b) => a.slot - b.slot);
}

/** The day mission not received yet (out, or back and waiting to be opened), if any. */
export function openMission(missions: readonly Mission[]): Mission | undefined {
  return missions.find((m) => m.claimedAt === undefined && !isNightMission(m));
}

/** The night mission not received yet, if any. */
export function openNightMission(missions: readonly Mission[]): Mission | undefined {
  return missions.find((m) => m.claimedAt === undefined && isNightMission(m));
}

/** The mission `pokemonId` is away on (until what it brought is opened), if any. */
export function missionAway(missions: readonly Mission[], pokemonId: number): Mission | undefined {
  return missions.find((m) => m.claimedAt === undefined && m.pokemonId === pokemonId);
}

export const isBack = (mission: Pick<Mission, 'endsAt'>, now: Date) =>
  now.getTime() >= Date.parse(mission.endsAt);

/** Pokémon away on a mission (until what it brought is opened). */
export function awayIds(missions: readonly Mission[]): Set<number> {
  return new Set(missions.filter((m) => m.claimedAt === undefined).map((m) => m.pokemonId));
}

/** A day mission can't be sent while another one is out or waiting to be opened. */
export function missionBlock(missions: readonly Mission[]): 'busy' | null {
  return openMission(missions) ? 'busy' : null;
}

/**
 * Why no night mission can be sent: it isn't night ('closed'), one is still out or waiting
 * to be opened ('busy'), or this night already had one ('done'). `nightKey` is the night
 * now (nightKeyAt), null outside it.
 */
export type NightBlock = 'closed' | 'busy' | 'done';

export function nightBlock(
  missions: readonly Mission[],
  nightKey: string | null,
): NightBlock | null {
  if (nightKey === null) return 'closed';
  if (openNightMission(missions)) return 'busy';
  return missions.some((m) => isNightMission(m) && m.dateKey === nightKey) ? 'done' : null;
}

/**
 * Why this Pokémon can't go: not captured, it is the companion, it is away on another
 * mission, it doesn't suit the place, or (day missions) it already went on one that day.
 */
export type MissionMemberBlock = 'not-captured' | 'companion' | 'away' | 'type' | 'tired';

export function memberBlock(
  place: MissionPlace,
  pokemonId: number,
  types: readonly string[],
  collection: Readonly<Record<number, CollectionEntry>>,
  companionId: number | null,
  missions: readonly Mission[],
  dateKey: string,
): MissionMemberBlock | null {
  if (!collection[pokemonId]?.captured) return 'not-captured';
  if (companionId === pokemonId) return 'companion';
  if (missionAway(missions, pokemonId)) return 'away';
  if (!fitsPlace(place, types, pokemonId)) return 'type';
  if (isNightPlace(place)) return null;
  return missionsOn(missions, dateKey).some((m) => m.pokemonId === pokemonId) ? 'tired' : null;
}

/** The order the next day mission sent on `dateKey` takes. */
export const nextDaySlot = (missions: readonly Mission[], dateKey: string) =>
  missionsOn(missions, dateKey).reduce((max, m) => Math.max(max, m.slot), 0) + 1;

/**
 * The mission to send now: the next order of the day (or NIGHT_SLOT for the night of
 * `dateKey`), back in the place's hours.
 */
export function newMission(
  missions: readonly Mission[],
  dateKey: string,
  place: MissionPlaceId,
  pokemonId: number,
  now: Date,
): Mission {
  const spot = missionPlace(place);
  const night = place === NIGHT_PLACE.id;
  const hours = spot?.hours ?? DAY_MISSION_HOURS;
  return {
    dateKey,
    slot: night ? NIGHT_SLOT : nextDaySlot(missions, dateKey),
    place,
    pokemonId,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + hours * 3_600_000).toISOString(),
  };
}

/** Species a mission can bring back from `place`: never met, not legendary or mythical. */
export function friendCandidates(
  place: MissionPlace,
  index: readonly SpeciesIndexEntry[],
  collection: Readonly<Record<number, CollectionEntry>>,
  met: ReadonlySet<number>,
): SpeciesIndexEntry[] {
  return index.filter(
    (s) =>
      !s.legendary &&
      !s.mythical &&
      !collection[s.id] &&
      !met.has(s.id) &&
      selectionWeight(s) > 0 &&
      fitsPlace(place, s.types, s.id),
  );
}

export const missionSeed = (userId: string, m: MissionKey) =>
  `${userId}:mission:${m.dateKey}:${m.slot}`;

/**
 * What `mission` brings back: 1 to 3 coins, an item of the place (30%; 40% at night), and
 * a new species that suits the place and befriended it (5%), picked by rarity like the
 * daily draw.
 * Seeded by the user and the mission, so the coins and the item never change; the friend
 * also depends on who is still left to meet.
 */
export function rollMissionReward(
  userId: string,
  mission: Mission,
  receivedOn: string,
  candidates: readonly SpeciesIndexEntry[],
): MissionReward {
  const place = missionPlace(mission.place);
  const rng = mulberry32(hashString(missionSeed(userId, mission)));
  const span = MISSION_COINS_MAX - MISSION_COINS_MIN + 1;
  const coins = MISSION_COINS_MIN + Math.min(span - 1, Math.floor(rng() * span));

  let item: string | null = null;
  const itemRoll = rng();
  const pool = place ? placeItems(place) : [];
  const itemPick = rng();
  if (itemRoll < (place?.itemChance ?? MISSION_ITEM_CHANCE) && pool.length > 0) {
    item = pool[Math.floor(itemPick * pool.length)] ?? null;
  }

  let friend: number | null = null;
  const friendRoll = rng();
  if (friendRoll < MISSION_FRIEND_CHANCE && candidates.length > 0) {
    friend = weightedPick(candidates, selectionWeight, rng).id;
  }
  return { dateKey: receivedOn, coins, item, friend };
}

/** Coins brought by missions received up to and including `untilKey` (all when absent). */
export function missionCoins(missions: readonly Mission[], untilKey?: string): number {
  let coins = 0;
  for (const m of missions) {
    if (m.reward && (untilKey === undefined || m.reward.dateKey <= untilKey)) {
      coins += m.reward.coins;
    }
  }
  return coins;
}

/** Items brought by missions, with the day each was received. */
export function missionItems(missions: readonly Mission[]): { dateKey: string; item: string }[] {
  const items: { dateKey: string; item: string }[] = [];
  for (const m of missions) {
    if (m.reward?.item) items.push({ dateKey: m.reward.dateKey, item: m.reward.item });
  }
  return items;
}

/** The line of the story telling what happened at the place (always the same one). */
export function missionEvent(mission: Mission, name: string): string {
  const events = missionPlace(mission.place)?.events ?? [];
  if (events.length === 0) return `${name} explorou o lugar.`;
  const pick = events[hashString(`${missionKey(mission)}:${mission.place}`) % events.length]!;
  return pick.replace('{n}', name);
}
