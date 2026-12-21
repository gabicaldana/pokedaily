import { excludedForExtra } from '@/domain/drawPool';
import { rollGender } from '@/domain/gender';
import { rollNature } from '@/domain/natures';
import {
  friendCandidates,
  isBack,
  isNightPlace,
  memberBlock,
  missionBlock,
  missionPlace,
  missionSeed,
  newMission,
  nightBlock,
  nightKeyAt,
  rollMissionReward,
  sameMission,
  type MissionPlaceId,
} from '@/domain/missions';
import { speciesName } from '@/domain/speciesIndex';
import type { CollectionEntry, Mission, MissionKey, SpeciesIndexEntry } from '@/domain/models';
import type { AppStorage } from '@/services/storage/storage';

/** A mission can't be sent or opened now; `message` is shown to the user as is. */
export class MissionError extends Error {
  override name = 'MissionError';
}

const typesFrom =
  (index: readonly SpeciesIndexEntry[]) =>
  (pokemonId: number): readonly string[] =>
    index.find((s) => s.id === pokemonId)?.types ?? [];

/**
 * Sends a captured Pokémon on a mission to `place`: a day mission on `dateKey` (today),
 * or, to the night walk, the mission of the night `now` is in. The storage checks the
 * rules again in the same write, so a double tap throws MissionConflict.
 */
export async function sendMission(
  storage: AppStorage,
  dateKey: string,
  place: MissionPlaceId,
  pokemonId: number,
  index: readonly SpeciesIndexEntry[],
  now: Date = new Date(),
): Promise<Mission> {
  const [missions, collection, companion] = await Promise.all([
    storage.getMissions(),
    storage.getCollection(),
    storage.getCompanion(),
  ]);
  const spot = missionPlace(place);
  if (!spot) throw new MissionError('Esse lugar não existe.');
  let key = dateKey;
  if (isNightPlace(spot)) {
    const nightKey = nightKeyAt(now);
    const block = nightBlock(missions, nightKey);
    if (block === 'closed') throw new MissionError('As missões noturnas saem das 20h às 4h.');
    if (block === 'busy') throw new MissionError('Já tem um Pokémon no passeio noturno.');
    if (block === 'done') {
      throw new MissionError('Esta noite já teve uma missão. Amanhã à noite tem mais.');
    }
    key = nightKey!;
  } else if (missionBlock(missions)) {
    throw new MissionError('Já tem um Pokémon em missão.');
  }
  const typesOf = typesFrom(index);
  const member = memberBlock(
    spot,
    pokemonId,
    typesOf(pokemonId),
    collection,
    companion.pokemonId,
    missions,
    key,
  );
  if (member === 'companion') throw new MissionError('O companheiro fica com você.');
  if (member === 'away') throw new MissionError('Esse Pokémon já está em missão.');
  if (member === 'tired') {
    throw new MissionError(`${speciesName(pokemonId)} precisa descansar. Amanhã vai estar melhor.`);
  }
  if (member) throw new MissionError('Esse Pokémon não pode ir para esse lugar.');

  const mission = newMission(missions, key, place, pokemonId, now);
  await storage.startMission(mission, typesOf);
  return mission;
}

/** What opening a mission gave: the mission as saved, and the new Pokémon's row. */
export interface MissionClaim {
  mission: Mission;
  friend: CollectionEntry | null;
}

/**
 * Opens what a mission that is back brought (see rollMissionReward), on `dateKey`
 * (today): the coins and the item count from today, and a new Pokémon, if one came,
 * joins the Pokédex already captured. Everything is written at once.
 */
export async function claimMission(
  storage: AppStorage,
  key: MissionKey,
  dateKey: string,
  index: readonly SpeciesIndexEntry[],
  now: Date = new Date(),
): Promise<MissionClaim> {
  const [userId, missions, collection, history, evolutions, gifts] = await Promise.all([
    storage.getUserId(),
    storage.getMissions(),
    storage.getCollection(),
    storage.getHistory(),
    storage.getEvolutions(),
    storage.getGifts(),
  ]);
  const mission = missions.find((m) => sameMission(m, key));
  if (!mission || mission.claimedAt !== undefined) {
    throw new MissionError('O que essa missão trouxe já foi aberto.');
  }
  if (!isBack(mission, now)) throw new MissionError('Essa missão ainda não voltou.');
  const place = missionPlace(mission.place);
  // Everyone met so far, today included, stays out (like an extra reveal).
  const met = excludedForExtra(history, evolutions, dateKey, missions, gifts);
  const candidates = place ? friendCandidates(place, index, collection, met) : [];
  const reward = rollMissionReward(userId, mission, dateKey, candidates);

  const claimed: Mission = { ...mission, claimedAt: now.toISOString(), reward };
  let friend: CollectionEntry | null = null;
  if (reward.friend !== null) {
    const species = index.find((s) => s.id === reward.friend);
    const gender = species
      ? rollGender(species.genderRate, missionSeed(userId, mission))
      : undefined;
    friend = {
      pokemonId: reward.friend,
      discoveredAt: now.toISOString(),
      captured: true,
      favorite: false,
      ...(gender ? { gender } : {}),
      nature: rollNature(missionSeed(userId, mission)),
      metOnMission: { dateKey: mission.dateKey, slot: mission.slot },
    };
  }
  await storage.claimMission(claimed, friend ?? undefined);
  return { mission: claimed, friend };
}
