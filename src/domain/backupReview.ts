import evolutionItems from '@/data/evolution-items.json';
import { formatDateKey } from '@/lib/date';
import type { UserData } from './backup';
import { coinsEarned, sortPurchases } from './coins';
import { evolutions as ALL_EVOLUTIONS } from './evolutionRules';
import { dayEntry, entryKey } from './extraDraws';
import { recaptureBlock } from './evolve';
import { giftCoins, giftItems, sortGifts } from './gifts';
import { seenOnTime } from './history';
import {
  MISSION_COINS_MAX,
  MISSION_COINS_MIN,
  NIGHT_SLOT,
  fitsPlace,
  isNightPlace,
  missionCoins,
  missionItems,
  missionKey,
  missionPlace,
  nightKeyAt,
  placeItems,
  sortMissions,
} from './missions';
import type {
  CollectionEntry,
  EvolutionEvent,
  Gift,
  HistoryEntry,
  Mission,
  Purchase,
  SpeciesIndexEntry,
} from './models';
import { isNatureId } from './natures';
import { SHOP_ITEMS } from './shop';
import { getIndexEntry } from './speciesIndex';

/**
 * Something in a backup that is well formed but doesn't add up, and how it was fixed.
 * Files that are damaged (wrong fields) are rejected earlier, by parseBackup.
 */
export type BackupFix =
  /** Days dated after today were removed (with their extra reveals). */
  | { kind: 'futureDays'; count: number }
  /** An evolution dated after today was removed. */
  | { kind: 'futureEvolution'; from: number; to: number }
  /** The last bond day was after today: it now points at the last day that can count. */
  | { kind: 'futureBondDay' }
  /** A capture came with an item the app doesn't know: the day keeps no item. */
  | { kind: 'unknownItem'; dateKey: string; item: string }
  /** An evolution between species that don't evolve into each other was removed. */
  | { kind: 'unknownEvolution'; from: number; to: number }
  /** An evolution spent an item that wasn't in the bag yet: it no longer spends it. */
  | { kind: 'itemNotOwned'; from: number; to: number; dateKey: string; item: string }
  /** A species that evolved is captured without having shown up again: back to discovered. */
  | { kind: 'recaptureBlocked'; pokemonId: number }
  /** A species marked as evolved with no matching evolution: the mark was removed. */
  | { kind: 'orphanEvolvedFrom'; pokemonId: number; from: number }
  /** The companion isn't captured: no companion (the day already counted stays). */
  | { kind: 'companionNotCaptured'; pokemonId: number }
  /** A purchase dated after today was removed. */
  | { kind: 'futurePurchase'; dateKey: string; item: string }
  /** A purchase of something the shop doesn't sell was removed. */
  | { kind: 'unknownPurchase'; dateKey: string; item: string }
  /** A purchase the coins earned by then didn't pay for was removed. */
  | { kind: 'purchaseNotAffordable'; dateKey: string; item: string; price: number }
  /** An extra reveal without its day's Pokémon revealed on time, or itself not revealed. */
  | { kind: 'extraWithoutDay'; dateKey: string; pokemonId: number }
  /** An extra reveal the coins earned by then didn't pay for was removed. */
  | { kind: 'extraNotAffordable'; dateKey: string; pokemonId: number; price: number }
  /** A mission sent or received after today was removed. */
  | { kind: 'futureMission'; dateKey: string; pokemonId: number }
  /** A mission to a place the app doesn't know was removed. */
  | { kind: 'unknownMissionPlace'; dateKey: string; pokemonId: number }
  /** A Pokémon sent on a second day mission the same day: the later one was removed. */
  | { kind: 'repeatedMission'; dateKey: string; pokemonId: number }
  /** A night mission out of the night's hours, or with a day mission's order: removed. */
  | { kind: 'invalidMission'; dateKey: string; pokemonId: number }
  /** A mission still out that can't be (another after it, or its Pokémon not free). */
  | { kind: 'openMissionDropped'; dateKey: string; pokemonId: number }
  /** What a mission brought didn't follow the rules: it was adjusted. */
  | { kind: 'missionRewardFixed'; dateKey: string; pokemonId: number }
  /** A Pokémon a mission brought back was missing from the Pokédex: it is back. */
  | { kind: 'missionFriendRestored'; pokemonId: number }
  /** A Pokémon marked as met on a mission that isn't in the copy: the mark was removed. */
  | { kind: 'orphanMetOnMission'; pokemonId: number }
  /** A gift received after today was removed. */
  | { kind: 'futureGift'; code: string }
  /** A gift of an item or a Pokémon the app doesn't know was removed. */
  | { kind: 'unknownGift'; code: string }
  /** An extra reveal paid with a gift that isn't in the copy, or was already used. */
  | { kind: 'extraGiftInvalid'; dateKey: string; pokemonId: number }
  /** A Pokémon marked as a gift that isn't in the copy: the mark was removed. */
  | { kind: 'orphanGift'; pokemonId: number }
  /** A Pokémon received as a gift was missing from the Pokédex: it is back. */
  | { kind: 'giftPokemonRestored'; pokemonId: number }
  /** A nature the app doesn't know: dropped, and rolled again on opening (same seed). */
  | { kind: 'unknownNature'; pokemonId: number; nature: string };

export interface BackupReview {
  data: UserData;
  fixes: BackupFix[];
}

export interface ReviewRules {
  /** Pairs that really evolve, as `from>to`. */
  evolutionPairs: ReadonlySet<string>;
  /** Item slugs the app knows. */
  items: ReadonlySet<string>;
  /** Items the shop sells (all of them when absent). */
  shopItems?: ReadonlySet<string>;
  /** Species data, to check who a mission brought back (not checked when absent). */
  species?: (id: number) => Pick<SpeciesIndexEntry, 'types' | 'legendary' | 'mythical'> | undefined;
}

const pairKey = (from: number, to: number) => `${from}>${to}`;

export const DEFAULT_REVIEW_RULES: ReviewRules = {
  evolutionPairs: new Set(ALL_EVOLUTIONS.map((e) => pairKey(e.from, e.to))),
  items: new Set(Object.keys(evolutionItems)),
  shopItems: new Set(SHOP_ITEMS),
  species: getIndexEntry,
};

/**
 * Evolutions whose item was really in the bag when they happened (from a capture, the
 * shop, a mission or a gift). Items gained on a day can be spent that same day; evolutions are taken in date order, keeping their order
 * within a day. An evolution whose item wasn't there keeps happening, spending nothing.
 */
function spendOnlyOwnedItems(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[],
  purchases: readonly Purchase[],
  missions: readonly Mission[],
  gifts: readonly Gift[],
  fixes: BackupFix[],
): EvolutionEvent[] {
  const gains = [
    ...history.filter((h): h is HistoryEntry & { item: string } => typeof h.item === 'string'),
    ...purchases,
    ...missionItems(missions),
    ...giftItems(gifts),
  ].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const order = evolutions
    .map((event, index) => ({ event, index }))
    .sort((a, b) => a.event.dateKey.localeCompare(b.event.dateKey) || a.index - b.index);

  const bag = new Map<string, number>();
  const kept = [...evolutions];
  let g = 0;
  for (const { event, index } of order) {
    for (; g < gains.length && gains[g]!.dateKey <= event.dateKey; g++) {
      const item = gains[g]!.item;
      bag.set(item, (bag.get(item) ?? 0) + 1);
    }
    if (!event.item) continue;
    const left = bag.get(event.item) ?? 0;
    if (left > 0) {
      bag.set(event.item, left - 1);
    } else {
      fixes.push({ kind: 'itemNotOwned', ...event, item: event.item });
      kept[index] = { dateKey: event.dateKey, from: event.from, to: event.to };
    }
  }
  return kept;
}

/**
 * Extra reveals that could happen: revealed on their day, after that day's own Pokémon
 * was revealed on time. The others are removed.
 */
function reviewExtras(history: readonly HistoryEntry[], fixes: BackupFix[]): HistoryEntry[] {
  return history.filter((h) => {
    if (h.extra === undefined) return true;
    const day = dayEntry(history, h.dateKey);
    if (day && seenOnTime(day) && seenOnTime(h)) return true;
    fixes.push({ kind: 'extraWithoutDay', dateKey: h.dateKey, pokemonId: h.pokemonId });
    return false;
  });
}

type Spending =
  | { at: string; dateKey: string; price: number; purchase: Purchase }
  | { at: string; dateKey: string; price: number; extra: HistoryEntry };

/**
 * Purchases and extra reveals that could happen: purchases not after today and of an
 * item on sale, and both paid by the coins earned up to that day (days, missions and gifts;
 * coins of a day can be spent that same day). Taken in the order they were made; one that
 * the balance didn't cover is dropped and the next ones are checked against what is left.
 * An extra reveal paid with a gift needs an extra reveal gift received by then and not
 * used before.
 */
function reviewSpending(
  purchases: readonly Purchase[],
  history: readonly HistoryEntry[],
  missions: readonly Mission[],
  gifts: readonly Gift[],
  todayKey: string,
  rules: ReviewRules,
  fixes: BackupFix[],
): { purchases: Purchase[]; history: HistoryEntry[] } {
  const spendings: Spending[] = purchases.map((p) => ({
    at: p.at,
    dateKey: p.dateKey,
    price: p.price,
    purchase: p,
  }));
  for (const h of history) {
    if (h.extra === undefined) continue;
    spendings.push({ at: h.revealedAt ?? '', dateKey: h.dateKey, price: h.price ?? 0, extra: h });
  }
  spendings.sort(
    (a, b) =>
      a.dateKey.localeCompare(b.dateKey) ||
      a.at.localeCompare(b.at) ||
      ('extra' in a ? (a.extra.extra ?? 0) : 0) - ('extra' in b ? (b.extra.extra ?? 0) : 0),
  );

  const kept: Purchase[] = [];
  const dropped = new Set<string>();
  const usedGifts = new Set<string>();
  let spent = 0;
  for (const s of spendings) {
    const paidWith = 'extra' in s ? s.extra.gift : undefined;
    if (paidWith !== undefined) {
      const gift = gifts.find((g) => g.code === paidWith);
      if (
        gift?.reward.kind === 'extra' &&
        gift.dateKey <= s.dateKey &&
        !usedGifts.has(paidWith) &&
        s.price === 0
      ) {
        usedGifts.add(paidWith);
      } else {
        dropped.add(entryKey((s as { extra: HistoryEntry }).extra));
        fixes.push({
          kind: 'extraGiftInvalid',
          dateKey: s.dateKey,
          pokemonId: (s as { extra: HistoryEntry }).extra.pokemonId,
        });
      }
      continue;
    }
    if ('purchase' in s && s.dateKey > todayKey) {
      fixes.push({ kind: 'futurePurchase', dateKey: s.dateKey, item: s.purchase.item });
    } else if ('purchase' in s && rules.shopItems && !rules.shopItems.has(s.purchase.item)) {
      fixes.push({ kind: 'unknownPurchase', dateKey: s.dateKey, item: s.purchase.item });
    } else if (
      coinsEarned(history, s.dateKey) +
        missionCoins(missions, s.dateKey) +
        giftCoins(gifts, s.dateKey) -
        spent >=
      s.price
    ) {
      spent += s.price;
      if ('purchase' in s) kept.push(s.purchase);
    } else if ('purchase' in s) {
      fixes.push({
        kind: 'purchaseNotAffordable',
        dateKey: s.dateKey,
        item: s.purchase.item,
        price: s.price,
      });
    } else {
      dropped.add(entryKey(s.extra));
      fixes.push({
        kind: 'extraNotAffordable',
        dateKey: s.dateKey,
        pokemonId: s.extra.pokemonId,
        price: s.price,
      });
    }
  }
  return {
    purchases: sortPurchases(kept),
    history: history.filter((h) => !dropped.has(entryKey(h))),
  };
}

/**
 * Missions that could happen: sent and received by today, to a known place, each Pokémon
 * on one day mission a day, night missions sent at night, and only the last day mission
 * and the last night mission still out (never the same Pokémon in both). What they brought
 * follows the rules: 1 to 3 coins, an item of the place, a friend of the place that isn't
 * legendary or mythical.
 */
function reviewMissions(
  input: readonly Mission[],
  todayKey: string,
  rules: ReviewRules,
  fixes: BackupFix[],
): Mission[] {
  const kept: Mission[] = [];
  const sent = new Set<string>();
  for (const m of sortMissions(input)) {
    const place = missionPlace(m.place);
    if (m.dateKey > todayKey || (m.reward && m.reward.dateKey > todayKey)) {
      fixes.push({ kind: 'futureMission', dateKey: m.dateKey, pokemonId: m.pokemonId });
      continue;
    }
    if (!place) {
      fixes.push({ kind: 'unknownMissionPlace', dateKey: m.dateKey, pokemonId: m.pokemonId });
      continue;
    }
    const night = isNightPlace(place);
    if (
      night !== (m.slot === NIGHT_SLOT) ||
      (night && nightKeyAt(new Date(m.startedAt)) !== m.dateKey)
    ) {
      fixes.push({ kind: 'invalidMission', dateKey: m.dateKey, pokemonId: m.pokemonId });
      continue;
    }
    if (!night) {
      const pokemonDay = `${m.dateKey}:${m.pokemonId}`;
      if (sent.has(pokemonDay)) {
        fixes.push({ kind: 'repeatedMission', dateKey: m.dateKey, pokemonId: m.pokemonId });
        continue;
      }
      sent.add(pokemonDay);
    }

    let mission = m;
    if (m.reward) {
      const r = m.reward;
      const coins = Math.min(MISSION_COINS_MAX, Math.max(MISSION_COINS_MIN, r.coins));
      const item =
        r.item && rules.items.has(r.item) && placeItems(place).includes(r.item) ? r.item : null;
      const species = r.friend && rules.species ? rules.species(r.friend) : undefined;
      const friend =
        r.friend &&
        (!rules.species ||
          (species &&
            !species.legendary &&
            !species.mythical &&
            fitsPlace(place, species.types, r.friend)))
          ? r.friend
          : null;
      if (coins !== r.coins || item !== r.item || friend !== r.friend) {
        fixes.push({ kind: 'missionRewardFixed', dateKey: m.dateKey, pokemonId: m.pokemonId });
        mission = { ...m, reward: { ...r, coins, item, friend } };
      }
    }
    kept.push(mission);
  }

  // Only the last day mission and the last night mission can still be out.
  const lastDay = kept.filter((k) => k.slot !== NIGHT_SLOT).at(-1);
  const lastNight = kept.filter((k) => k.slot === NIGHT_SLOT).at(-1);
  const isLast = (m: Mission) => m === lastDay || m === lastNight;
  const open = kept.filter((m) => m.claimedAt === undefined && isLast(m));
  const [first, second] = [...open].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  // The same Pokémon can't be out on both: the one sent later is cancelled.
  const twice = second && first && second.pokemonId === first.pokemonId ? second : undefined;
  return kept.filter((m) => {
    if (m.claimedAt !== undefined || (isLast(m) && m !== twice)) return true;
    fixes.push({ kind: 'openMissionDropped', dateKey: m.dateKey, pokemonId: m.pokemonId });
    return false;
  });
}

/** Gifts that could happen: received by today, of an item or a Pokémon the app knows. */
function reviewGifts(
  input: readonly Gift[],
  todayKey: string,
  rules: ReviewRules,
  fixes: BackupFix[],
): Gift[] {
  return sortGifts(input).filter((g) => {
    if (g.dateKey > todayKey) {
      fixes.push({ kind: 'futureGift', code: g.code });
      return false;
    }
    const r = g.reward;
    if (
      (r.kind === 'item' && !rules.items.has(r.item)) ||
      (r.kind === 'pokemon' && rules.species && !rules.species(r.pokemonId))
    ) {
      fixes.push({ kind: 'unknownGift', code: g.code });
      return false;
    }
    return true;
  });
}

/**
 * Checks that the parts of a backup agree with each other and fixes what doesn't, so the
 * bag never goes below zero and the evolution rules (domain/evolve) hold after restoring.
 * Things that look odd but can happen are left alone: an evolved species that was released
 * afterwards, or a previous form captured again after showing up on a later day.
 * Requirements (bond days, hour, gender) aren't checked again: the rules may change
 * between versions. Reviewing data that was already reviewed changes nothing.
 */
export function reviewBackup(
  input: UserData,
  todayKey: string,
  rules: ReviewRules = DEFAULT_REVIEW_RULES,
): BackupReview {
  const fixes: BackupFix[] = [];

  // 1. Nothing can have happened after today.
  let history = input.history.filter((h) => h.dateKey <= todayKey);
  const futureDays = new Set(
    input.history.filter((h) => h.dateKey > todayKey).map((h) => h.dateKey),
  ).size;
  if (futureDays > 0) fixes.push({ kind: 'futureDays', count: futureDays });

  let evolutions: EvolutionEvent[] = [];
  for (const e of input.evolutions) {
    if (e.dateKey <= todayKey) evolutions.push(e);
    else fixes.push({ kind: 'futureEvolution', from: e.from, to: e.to });
  }

  let companion = input.companion;
  if (companion.lastBondDay !== null && companion.lastBondDay > todayKey) {
    const lastOnTime = history
      .filter(seenOnTime)
      .reduce<string | null>(
        (last, h) => (last === null || h.dateKey > last ? h.dateKey : last),
        null,
      );
    companion = { ...companion, lastBondDay: lastOnTime };
    fixes.push({ kind: 'futureBondDay' });
  }

  // 2. Items the app doesn't know (a capture that rolled nothing keeps `item: null`).
  history = history.map((h) => {
    if (typeof h.item !== 'string' || rules.items.has(h.item)) return h;
    fixes.push({ kind: 'unknownItem', dateKey: h.dateKey, item: h.item });
    return { ...h, item: null };
  });

  // 3. Extra reveals made after their day's reveal; purchases of items on sale; both paid
  // by the coins earned up to their day.
  history = reviewExtras(history, fixes);
  let missions = reviewMissions(input.missions, todayKey, rules, fixes);
  const gifts = reviewGifts(input.gifts, todayKey, rules, fixes);
  const spending = reviewSpending(
    input.purchases,
    history,
    missions,
    gifts,
    todayKey,
    rules,
    fixes,
  );
  history = spending.history;
  const purchases = spending.purchases;

  // 4. Evolutions that exist, spending only items that were in the bag.
  evolutions = evolutions.filter((e) => {
    if (rules.evolutionPairs.has(pairKey(e.from, e.to))) return true;
    fixes.push({ kind: 'unknownEvolution', from: e.from, to: e.to });
    return false;
  });
  evolutions = spendOnlyOwnedItems(history, evolutions, purchases, missions, gifts, fixes);

  // 5. The Pokédex agrees with the evolutions kept.
  const done = new Set(evolutions.map((e) => pairKey(e.from, e.to)));
  const collection: Record<number, CollectionEntry> = {};
  for (const original of Object.values(input.collection)) {
    let entry = original;
    if (entry.evolvedFrom && !done.has(pairKey(entry.evolvedFrom.pokemonId, entry.pokemonId))) {
      fixes.push({
        kind: 'orphanEvolvedFrom',
        pokemonId: entry.pokemonId,
        from: entry.evolvedFrom.pokemonId,
      });
      entry = { ...entry };
      delete entry.evolvedFrom;
    }
    if (
      entry.metOnMission &&
      !missions.some((m) => missionKey(m) === missionKey(entry.metOnMission!))
    ) {
      fixes.push({ kind: 'orphanMetOnMission', pokemonId: entry.pokemonId });
      entry = { ...entry };
      delete entry.metOnMission;
    }
    const giftOf = (e: CollectionEntry) =>
      gifts.find(
        (g) =>
          g.code === e.gift && g.reward.kind === 'pokemon' && g.reward.pokemonId === e.pokemonId,
      );
    if (entry.gift && !giftOf(entry)) {
      fixes.push({ kind: 'orphanGift', pokemonId: entry.pokemonId });
      entry = { ...entry };
      delete entry.gift;
    }
    if (entry.nature !== undefined && !isNatureId(entry.nature)) {
      fixes.push({ kind: 'unknownNature', pokemonId: entry.pokemonId, nature: entry.nature });
      entry = { ...entry };
      delete entry.nature;
    }
    // A Pokémon that came as a gift was given, not drawn: the recapture rule doesn't apply.
    if (entry.captured && !entry.gift && recaptureBlock(entry.pokemonId, history, evolutions)) {
      fixes.push({ kind: 'recaptureBlocked', pokemonId: entry.pokemonId });
      entry = { ...entry, captured: false };
    }
    collection[entry.pokemonId] = entry;
  }

  // 6. Pokémon brought back by missions are in the Pokédex.
  for (const m of missions) {
    const friend = m.reward?.friend;
    if (!friend || collection[friend]) continue;
    fixes.push({ kind: 'missionFriendRestored', pokemonId: friend });
    collection[friend] = {
      pokemonId: friend,
      discoveredAt: m.claimedAt ?? m.endsAt,
      captured: true,
      favorite: false,
      metOnMission: { dateKey: m.dateKey, slot: m.slot },
    };
  }

  // 6b. Pokémon received as gifts are in the Pokédex.
  for (const g of gifts) {
    if (g.reward.kind !== 'pokemon' || collection[g.reward.pokemonId]) continue;
    fixes.push({ kind: 'giftPokemonRestored', pokemonId: g.reward.pokemonId });
    collection[g.reward.pokemonId] = {
      pokemonId: g.reward.pokemonId,
      discoveredAt: g.at,
      captured: true,
      favorite: false,
      gift: g.code,
    };
  }

  // 7. The companion is someone captured.
  if (companion.pokemonId !== null && !collection[companion.pokemonId]?.captured) {
    fixes.push({ kind: 'companionNotCaptured', pokemonId: companion.pokemonId });
    companion = { ...companion, pokemonId: null };
  }

  // 8. A mission still out is of a captured Pokémon that isn't the companion.
  missions = missions.filter((m) => {
    if (
      m.claimedAt !== undefined ||
      (collection[m.pokemonId]?.captured && companion.pokemonId !== m.pokemonId)
    )
      return true;
    fixes.push({ kind: 'openMissionDropped', dateKey: m.dateKey, pokemonId: m.pokemonId });
    return false;
  });

  return {
    data: {
      userId: input.userId,
      history,
      collection,
      companion,
      evolutions,
      purchases,
      missions,
      gifts,
    },
    fixes,
  };
}

export interface FixNames {
  pokemon: (id: number) => string;
  item: (slug: string) => string;
}

const shortDate = (dateKey: string) => formatDateKey(dateKey, { day: '2-digit', month: '2-digit' });

/** One fix as a sentence for the restore confirmation. */
export function describeFix(fix: BackupFix, names: FixNames): string {
  switch (fix.kind) {
    case 'futureDays':
      return fix.count === 1
        ? 'Foi removido 1 dia do histórico com data depois de hoje.'
        : `Foram removidos ${fix.count} dias do histórico com data depois de hoje.`;
    case 'futureEvolution':
      return `A evolução de ${names.pokemon(fix.from)} em ${names.pokemon(fix.to)} tem data depois de hoje e foi removida.`;
    case 'futureBondDay':
      return 'O último dia de convivência estava depois de hoje e foi ajustado. Os dias já ganhos continuam.';
    case 'unknownItem':
      return `Um item que o app não conhece (${fix.item}) foi tirado do dia ${shortDate(fix.dateKey)}.`;
    case 'unknownEvolution':
      return `${names.pokemon(fix.from)} não evolui em ${names.pokemon(fix.to)}: essa evolução foi removida.`;
    case 'itemNotOwned':
      return `Na evolução de ${names.pokemon(fix.from)} em ${names.pokemon(fix.to)} (${shortDate(fix.dateKey)}), ${names.item(fix.item)} ainda não estava na mochila: o item não será descontado.`;
    case 'recaptureBlocked':
      return `${names.pokemon(fix.pokemonId)} volta a descoberto: só pode ser capturado de novo quando reaparecer como Pokémon do dia.`;
    case 'orphanEvolvedFrom':
      return `${names.pokemon(fix.pokemonId)} continua capturado, mas sem a marca de que evoluiu de ${names.pokemon(fix.from)}, porque essa evolução não está na cópia.`;
    case 'companionNotCaptured':
      return `${names.pokemon(fix.pokemonId)} não estava capturado e deixou de ser o companheiro.`;
    case 'futurePurchase':
      return `A compra de ${names.item(fix.item)} tem data depois de hoje e foi removida.`;
    case 'unknownPurchase':
      return `A compra de um item que a loja não vende (${fix.item}) foi removida.`;
    case 'purchaseNotAffordable':
      return `A compra de ${names.item(fix.item)} em ${shortDate(fix.dateKey)} custou mais moedas do que havia até aquele dia e foi removida.`;
    case 'extraWithoutDay':
      return `O encontro extra com ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} aconteceu sem o Pokémon do dia revelado e foi removido.`;
    case 'futureMission':
      return `A missão de ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} tem data depois de hoje e foi removida.`;
    case 'unknownMissionPlace':
      return `A missão de ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} foi para um lugar que o app não conhece e foi removida.`;
    case 'repeatedMission':
      return `${names.pokemon(fix.pokemonId)} foi em mais de uma missão do dia em ${shortDate(fix.dateKey)}: as que vieram depois da primeira foram removidas.`;
    case 'invalidMission':
      return `A missão de ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} não seguia o horário das missões noturnas e foi removida.`;
    case 'openMissionDropped':
      return `A missão de ${names.pokemon(fix.pokemonId)} que estava em andamento (${shortDate(fix.dateKey)}) não combina com o resto da cópia e foi cancelada.`;
    case 'missionRewardFixed':
      return `O que a missão de ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} trouxe estava fora das regras e foi ajustado.`;
    case 'missionFriendRestored':
      return `${names.pokemon(fix.pokemonId)}, que voltou junto de uma missão, não estava na Pokédex e foi incluído de novo.`;
    case 'orphanMetOnMission':
      return `${names.pokemon(fix.pokemonId)} continua na Pokédex, mas sem a marca da missão em que fez amizade, porque essa missão não está na cópia.`;
    case 'futureGift':
      return `O presente ${fix.code} tem data depois de hoje e foi removido.`;
    case 'unknownGift':
      return `O presente ${fix.code} traz algo que esta versão do app não conhece e foi removido.`;
    case 'extraGiftInvalid':
      return `O encontro extra com ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} foi pago com um presente que não está na cópia, ou que já tinha sido usado, e foi removido.`;
    case 'orphanGift':
      return `${names.pokemon(fix.pokemonId)} continua na Pokédex, mas sem a marca de presente, porque esse presente não está na cópia.`;
    case 'giftPokemonRestored':
      return `${names.pokemon(fix.pokemonId)}, que veio de presente, não estava na Pokédex e foi incluído de novo.`;
    case 'unknownNature':
      return `A natureza de ${names.pokemon(fix.pokemonId)} (${fix.nature}) não existe no app e será sorteada de novo.`;
    case 'extraNotAffordable':
      return `O encontro extra com ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} custou mais moedas do que havia até aquele dia e foi removido.`;
  }
}
