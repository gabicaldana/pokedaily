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
 * in a while, a new Pokémon that befriended it. One mission at a time, at most two sent
 * per day. What it brings is rolled when it is received and kept on the mission.
 */
export const DAY_MISSION_HOURS = 5;
export const DAY_MISSIONS_PER_DAY = 2;
export const MISSION_COINS_MIN = 1;
export const MISSION_COINS_MAX = 3;
export const MISSION_ITEM_CHANCE = 0.3;
export const MISSION_FRIEND_CHANCE = 0.05;

export type MissionPlaceId = Exclude<Biome, 'night' | 'rare'>;

export interface MissionPlace {
  id: MissionPlaceId;
  name: string;
  /** "para a Floresta", "no Mar"... */
  to: string;
  at: string;
  types: readonly string[];
  /** What happened there, for the story; `{n}` is the Pokémon's name. */
  events: readonly string[];
}

export const MISSION_PLACES: readonly MissionPlace[] = [
  {
    id: 'grassland',
    name: 'Campo',
    to: 'para o Campo',
    at: 'no Campo',
    types: ['normal', 'grass', 'bug', 'fairy', 'flying'],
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
    types: ['water', 'ice'],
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
    types: ['ice', 'water'],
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
    events: [
      '{n} voou acima das nuvens.',
      '{n} pegou carona numa corrente de vento.',
      '{n} viu a cidade inteira lá de cima.',
    ],
  },
];

const PLACES_BY_ID = new Map<string, MissionPlace>(MISSION_PLACES.map((p) => [p.id, p]));

export const missionPlace = (id: string): MissionPlace | undefined => PLACES_BY_ID.get(id);

/** A Pokémon can go to a place that has one of its types. */
export const fitsPlace = (place: MissionPlace, types: readonly string[]) =>
  types.some((t) => place.types.includes(t));

export const missionKey = (m: MissionKey) => `${m.dateKey}#${m.slot}`;

export const sameMission = (a: MissionKey, b: MissionKey) =>
  a.dateKey === b.dateKey && a.slot === b.slot;

/** Missions in the order they were sent: by day, then by order in the day. */
export function sortMissions(missions: readonly Mission[]): Mission[] {
  return [...missions].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.slot - b.slot);
}

/** Missions sent on `dateKey`, in their order. */
export function missionsOn(missions: readonly Mission[], dateKey: string): Mission[] {
  return missions.filter((m) => m.dateKey === dateKey).sort((a, b) => a.slot - b.slot);
}

/** The mission not received yet (out, or back and waiting to be opened), if any. */
export function openMission(missions: readonly Mission[]): Mission | undefined {
  return missions.find((m) => m.claimedAt === undefined);
}

export const isBack = (mission: Pick<Mission, 'endsAt'>, now: Date) =>
  now.getTime() >= Date.parse(mission.endsAt);

/** Pokémon away on a mission (until what it brought is opened). */
export function awayIds(missions: readonly Mission[]): Set<number> {
  return new Set(missions.filter((m) => m.claimedAt === undefined).map((m) => m.pokemonId));
}

/**
 * Why no mission can be sent now: one is still out or waiting to be opened ('busy'), or
 * the day's two were already sent ('tired').
 */
export type MissionBlock = 'busy' | 'tired';

export function missionBlock(missions: readonly Mission[], dateKey: string): MissionBlock | null {
  if (openMission(missions)) return 'busy';
  return missionsOn(missions, dateKey).length >= DAY_MISSIONS_PER_DAY ? 'tired' : null;
}

/** Why this Pokémon can't go: not captured, it is the companion, or no type of the place. */
export type MissionMemberBlock = 'not-captured' | 'companion' | 'type';

export function memberBlock(
  place: MissionPlace,
  pokemonId: number,
  types: readonly string[],
  collection: Readonly<Record<number, CollectionEntry>>,
  companionId: number | null,
): MissionMemberBlock | null {
  if (!collection[pokemonId]?.captured) return 'not-captured';
  if (companionId === pokemonId) return 'companion';
  return fitsPlace(place, types) ? null : 'type';
}

/** The mission to send now: the next order of the day, back in DAY_MISSION_HOURS. */
export function newMission(
  missions: readonly Mission[],
  dateKey: string,
  place: MissionPlaceId,
  pokemonId: number,
  now: Date,
): Mission {
  const slot = missionsOn(missions, dateKey).reduce((max, m) => Math.max(max, m.slot), 0) + 1;
  return {
    dateKey,
    slot,
    place,
    pokemonId,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + DAY_MISSION_HOURS * 3_600_000).toISOString(),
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
      fitsPlace(place, s.types),
  );
}

export const missionSeed = (userId: string, m: MissionKey) =>
  `${userId}:mission:${m.dateKey}:${m.slot}`;

/**
 * What `mission` brings back: 1 to 3 coins, an item of the place's types (30%), and a new
 * species of those types that befriended it (5%), picked by rarity like the daily draw.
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
  const pool = place ? itemPool(place.types) : [];
  const itemPick = rng();
  if (itemRoll < MISSION_ITEM_CHANCE && pool.length > 0) {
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
