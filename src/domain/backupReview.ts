import evolutionItems from '@/data/evolution-items.json';
import { formatDateKey } from '@/lib/date';
import type { UserData } from './backup';
import { coinsEarned, sortPurchases } from './coins';
import { evolutions as ALL_EVOLUTIONS } from './evolutionRules';
import { dayEntry, entryKey } from './extraDraws';
import { recaptureBlock } from './evolve';
import { seenOnTime } from './history';
import type { CollectionEntry, EvolutionEvent, HistoryEntry, Purchase } from './models';
import { SHOP_ITEMS } from './shop';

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
  | { kind: 'extraNotAffordable'; dateKey: string; pokemonId: number; price: number };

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
}

const pairKey = (from: number, to: number) => `${from}>${to}`;

export const DEFAULT_REVIEW_RULES: ReviewRules = {
  evolutionPairs: new Set(ALL_EVOLUTIONS.map((e) => pairKey(e.from, e.to))),
  items: new Set(Object.keys(evolutionItems)),
  shopItems: new Set(SHOP_ITEMS),
};

/**
 * Evolutions whose item was really in the bag when they happened (from a capture or the
 * shop). Items gained on a day can be spent that same day; evolutions are taken in date order, keeping their order
 * within a day. An evolution whose item wasn't there keeps happening, spending nothing.
 */
function spendOnlyOwnedItems(
  history: readonly HistoryEntry[],
  evolutions: readonly EvolutionEvent[],
  purchases: readonly Purchase[],
  fixes: BackupFix[],
): EvolutionEvent[] {
  const gains = [
    ...history.filter((h): h is HistoryEntry & { item: string } => typeof h.item === 'string'),
    ...purchases,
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
 * item on sale, and both paid by the coins earned up to that day (coins of a day can be
 * spent that same day). Taken in the order they were made; one that the balance didn't
 * cover is dropped and the next ones are checked against what is left.
 */
function reviewSpending(
  purchases: readonly Purchase[],
  history: readonly HistoryEntry[],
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
  let spent = 0;
  for (const s of spendings) {
    if ('purchase' in s && s.dateKey > todayKey) {
      fixes.push({ kind: 'futurePurchase', dateKey: s.dateKey, item: s.purchase.item });
    } else if ('purchase' in s && rules.shopItems && !rules.shopItems.has(s.purchase.item)) {
      fixes.push({ kind: 'unknownPurchase', dateKey: s.dateKey, item: s.purchase.item });
    } else if (coinsEarned(history, s.dateKey) - spent >= s.price) {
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
  const spending = reviewSpending(input.purchases, history, todayKey, rules, fixes);
  history = spending.history;
  const purchases = spending.purchases;

  // 4. Evolutions that exist, spending only items that were in the bag.
  evolutions = evolutions.filter((e) => {
    if (rules.evolutionPairs.has(pairKey(e.from, e.to))) return true;
    fixes.push({ kind: 'unknownEvolution', from: e.from, to: e.to });
    return false;
  });
  evolutions = spendOnlyOwnedItems(history, evolutions, purchases, fixes);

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
    if (entry.captured && recaptureBlock(entry.pokemonId, history, evolutions)) {
      fixes.push({ kind: 'recaptureBlocked', pokemonId: entry.pokemonId });
      entry = { ...entry, captured: false };
    }
    collection[entry.pokemonId] = entry;
  }

  // 6. The companion is someone captured.
  if (companion.pokemonId !== null && !collection[companion.pokemonId]?.captured) {
    fixes.push({ kind: 'companionNotCaptured', pokemonId: companion.pokemonId });
    companion = { ...companion, pokemonId: null };
  }

  return {
    data: { userId: input.userId, history, collection, companion, evolutions, purchases },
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
    case 'extraNotAffordable':
      return `O encontro extra com ${names.pokemon(fix.pokemonId)} em ${shortDate(fix.dateKey)} custou mais moedas do que havia até aquele dia e foi removido.`;
  }
}
