import { describe, expect, it } from 'vitest';
import type { UserData } from './backup';
import { bagFrom } from './bag';
import { describeFix, reviewBackup, type BackupFix } from './backupReview';

const TODAY = '2026-12-10';

const met = (dateKey: string, pokemonId: number, item?: string | null) => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T12:00:00.000Z`,
  late: false,
  ...(item !== undefined ? { item } : {}),
});

/** Eevee came with a Water Stone and became Vaporeon; Squirtle is the companion. */
const coherent: UserData = {
  userId: 'misty',
  gifts: [],
  history: [
    met('2026-12-01', 133, 'water-stone'),
    met('2026-12-02', 7, null),
    { dateKey: '2026-12-03', pokemonId: 25, revealedAt: null },
  ],
  collection: {
    133: {
      pokemonId: 133,
      discoveredAt: '2026-12-01T12:00:00.000Z',
      captured: false,
      favorite: false,
      gender: 'female',
      bondDays: 0,
    },
    134: {
      pokemonId: 134,
      discoveredAt: '2026-12-02T15:00:00.000Z',
      captured: true,
      favorite: true,
      gender: 'female',
      bondDays: 0,
      evolvedFrom: { pokemonId: 133, dateKey: '2026-12-02' },
    },
    7: {
      pokemonId: 7,
      discoveredAt: '2026-12-02T12:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'male',
      nature: 'calm',
      bondDays: 1,
    },
    25: {
      pokemonId: 25,
      discoveredAt: '2026-12-03T00:00:00.000Z',
      captured: false,
      favorite: false,
    },
  },
  companion: { pokemonId: 7, lastBondDay: '2026-12-02' },
  evolutions: [{ dateKey: '2026-12-02', from: 133, to: 134, item: 'water-stone' }],
  purchases: [],
  missions: [],
};

describe('reviewBackup', () => {
  it('leaves a coherent copy as it is', () => {
    const { data, fixes } = reviewBackup(coherent, TODAY);
    expect(fixes).toEqual([]);
    expect(data).toEqual(coherent);
  });

  it('accepts what can happen: an evolved species released, a previous form met again', () => {
    const copy: UserData = {
      ...coherent,
      history: [...coherent.history, met('2026-12-05', 133, null)],
      collection: {
        ...coherent.collection,
        133: { ...coherent.collection[133]!, captured: true },
        134: { ...coherent.collection[134]!, captured: false },
      },
    };
    expect(reviewBackup(copy, TODAY).fixes).toEqual([]);
  });

  it('removes what is dated after today', () => {
    const copy: UserData = {
      ...coherent,
      history: [...coherent.history, met('2026-12-11', 1), met('2026-12-12', 4)],
      collection: {
        ...coherent.collection,
        8: {
          pokemonId: 8,
          discoveredAt: '2026-12-12T12:00:00.000Z',
          captured: true,
          favorite: false,
          evolvedFrom: { pokemonId: 7, dateKey: '2026-12-12' },
        },
      },
      companion: { pokemonId: 7, lastBondDay: '2026-12-12' },
      evolutions: [...coherent.evolutions, { dateKey: '2026-12-12', from: 7, to: 8 }],
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([
      { kind: 'futureDays', count: 2 },
      { kind: 'futureEvolution', from: 7, to: 8 },
      { kind: 'futureBondDay' },
      { kind: 'orphanEvolvedFrom', pokemonId: 8, from: 7 },
    ]);
    expect(data.history).toEqual(coherent.history);
    expect(data.evolutions).toEqual(coherent.evolutions);
    // The last day that could have counted: the last one revealed on time.
    expect(data.companion).toEqual({ pokemonId: 7, lastBondDay: '2026-12-02' });
    expect(data.collection[8]?.evolvedFrom).toBeUndefined();
    expect(data.collection[8]?.captured).toBe(true);
  });

  it('drops items the app does not know, keeping the day', () => {
    const copy: UserData = {
      ...coherent,
      history: [...coherent.history, met('2026-12-04', 1, 'master-ball')],
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([{ kind: 'unknownItem', dateKey: '2026-12-04', item: 'master-ball' }]);
    expect(data.history.at(-1)).toEqual(met('2026-12-04', 1, null));
  });

  it('drops natures the app does not know, to be rolled again', () => {
    const copy: UserData = {
      ...coherent,
      collection: { ...coherent.collection, 7: { ...coherent.collection[7]!, nature: 'grumpy' } },
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([{ kind: 'unknownNature', pokemonId: 7, nature: 'grumpy' }]);
    expect(data.collection[7]).not.toHaveProperty('nature');
    expect(data.collection[7]?.captured).toBe(true);
  });

  it('removes evolutions that do not exist, and the mark on the species', () => {
    const copy: UserData = {
      ...coherent,
      collection: {
        ...coherent.collection,
        6: {
          pokemonId: 6,
          discoveredAt: '2026-12-04T12:00:00.000Z',
          captured: true,
          favorite: false,
          evolvedFrom: { pokemonId: 25, dateKey: '2026-12-04' },
        },
      },
      evolutions: [...coherent.evolutions, { dateKey: '2026-12-04', from: 25, to: 6 }],
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([
      { kind: 'unknownEvolution', from: 25, to: 6 },
      { kind: 'orphanEvolvedFrom', pokemonId: 6, from: 25 },
    ]);
    expect(data.evolutions).toEqual(coherent.evolutions);
  });

  it('only spends items that were already in the bag (same day counts)', () => {
    const copy: UserData = {
      ...coherent,
      // The stone arrives after Eevee evolved; a second Eevee → Jolteon spent a stone never owned.
      history: [
        met('2026-12-01', 133, null),
        met('2026-12-02', 7, null),
        met('2026-12-04', 1, 'water-stone'),
        met('2026-12-06', 2, 'thunder-stone'),
      ],
      collection: {
        ...coherent.collection,
        135: {
          pokemonId: 135,
          discoveredAt: '2026-12-06T12:00:00.000Z',
          captured: true,
          favorite: false,
          evolvedFrom: { pokemonId: 133, dateKey: '2026-12-06' },
        },
      },
      evolutions: [
        { dateKey: '2026-12-02', from: 133, to: 134, item: 'water-stone' },
        { dateKey: '2026-12-06', from: 133, to: 135, item: 'thunder-stone' },
        { dateKey: '2026-12-07', from: 133, to: 136, item: 'fire-stone' },
      ],
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([
      {
        kind: 'itemNotOwned',
        dateKey: '2026-12-02',
        from: 133,
        to: 134,
        item: 'water-stone',
      },
      { kind: 'itemNotOwned', dateKey: '2026-12-07', from: 133, to: 136, item: 'fire-stone' },
    ]);
    expect(data.evolutions).toEqual([
      { dateKey: '2026-12-02', from: 133, to: 134 },
      { dateKey: '2026-12-06', from: 133, to: 135, item: 'thunder-stone' },
      { dateKey: '2026-12-07', from: 133, to: 136 },
    ]);
    // The stone that arrived later is still in the bag, and nothing goes below zero.
    expect(bagFrom(data.history, data.evolutions)).toEqual({ 'water-stone': 1 });
  });

  it('sends back to discovered a previous form captured without showing up again', () => {
    const copy: UserData = {
      ...coherent,
      collection: { ...coherent.collection, 133: { ...coherent.collection[133]!, captured: true } },
      companion: { pokemonId: 133, lastBondDay: '2026-12-02' },
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([
      { kind: 'recaptureBlocked', pokemonId: 133 },
      { kind: 'companionNotCaptured', pokemonId: 133 },
    ]);
    expect(data.collection[133]?.captured).toBe(false);
    expect(data.companion).toEqual({ pokemonId: null, lastBondDay: '2026-12-02' });
  });

  it('keeps purchases paid by the coins of their day, and lets them pay for evolutions', () => {
    // Ten days on time (11-30 to 12-09): ten coins by 12-09, and the stone bought that day
    // is what Eevee used on the same day.
    const days = Array.from({ length: 10 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10);
      return met(d, 200 + i, null);
    });
    const copy: UserData = {
      ...coherent,
      history: [met('2026-11-29', 133, null), ...days],
      collection: {
        ...coherent.collection,
        135: {
          pokemonId: 135,
          discoveredAt: '2026-12-09T12:00:00.000Z',
          captured: true,
          favorite: false,
          evolvedFrom: { pokemonId: 133, dateKey: '2026-12-09' },
        },
      },
      companion: { pokemonId: null, lastBondDay: null },
      evolutions: [{ dateKey: '2026-12-09', from: 133, to: 135, item: 'thunder-stone' }],
      purchases: [
        { dateKey: '2026-12-09', at: '2026-12-09T12:00:00.000Z', item: 'thunder-stone', price: 10 },
      ],
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes.filter((f) => f.kind.includes('urchase') || f.kind === 'itemNotOwned')).toEqual(
      [],
    );
    expect(data.purchases).toEqual(copy.purchases);
    expect(data.evolutions).toEqual(copy.evolutions);
  });

  it('removes purchases from the future, of items not sold, or not paid for', () => {
    const buy = (dateKey: string, at: string, item: string) => ({
      dateKey,
      at: `${dateKey}T${at}:00.000Z`,
      item,
      price: 10,
    });
    // Two days on time (12-01 and 12-02): two coins, not enough for a stone.
    const copy: UserData = {
      ...coherent,
      purchases: [
        buy('2026-12-11', '08:00', 'fire-stone'),
        buy('2026-12-05', '12:00', 'master-ball'),
        buy('2026-12-05', '09:00', 'fire-stone'),
      ],
    };
    const { data, fixes } = reviewBackup(copy, TODAY);
    expect(fixes).toEqual([
      { kind: 'purchaseNotAffordable', dateKey: '2026-12-05', item: 'fire-stone', price: 10 },
      { kind: 'unknownPurchase', dateKey: '2026-12-05', item: 'master-ball' },
      { kind: 'futurePurchase', dateKey: '2026-12-11', item: 'fire-stone' },
    ]);
    expect(data.purchases).toEqual([]);
    expect(reviewBackup(data, TODAY).fixes).toEqual([]);
  });

  it('changes nothing the second time', () => {
    const messy: UserData = {
      ...coherent,
      history: [
        met('2026-12-01', 133, 'moon-ball'),
        met('2026-12-02', 7, null),
        met('2026-12-05', 133, null),
        met('2026-12-20', 1, 'water-stone'),
      ],
      collection: {
        ...coherent.collection,
        133: { ...coherent.collection[133]!, captured: true },
        134: { ...coherent.collection[134]!, captured: true },
      },
      companion: { pokemonId: 134, lastBondDay: '2026-12-20' },
      evolutions: [
        { dateKey: '2026-12-02', from: 133, to: 134, item: 'water-stone' },
        { dateKey: '2026-12-03', from: 7, to: 9 },
      ],
    };
    const first = reviewBackup(messy, TODAY);
    expect(first.fixes.length).toBeGreaterThan(0);
    const second = reviewBackup(first.data, TODAY);
    expect(second.fixes).toEqual([]);
    expect(second.data).toEqual(first.data);
  });
});

describe('describeFix', () => {
  const names = {
    pokemon: (id: number) => ({ 7: 'Squirtle', 133: 'Eevee', 134: 'Vaporeon' })[id] ?? `#${id}`,
    item: (slug: string) => (slug === 'water-stone' ? 'Water Stone' : slug),
  };

  it('writes one sentence per fix, with names', () => {
    const all: BackupFix[] = [
      { kind: 'futureDays', count: 1 },
      { kind: 'futureDays', count: 3 },
      { kind: 'futureEvolution', from: 133, to: 134 },
      { kind: 'futureBondDay' },
      { kind: 'unknownItem', dateKey: '2026-12-05', item: 'moon-ball' },
      { kind: 'unknownEvolution', from: 7, to: 134 },
      { kind: 'itemNotOwned', dateKey: '2026-12-03', from: 133, to: 134, item: 'water-stone' },
      { kind: 'recaptureBlocked', pokemonId: 133 },
      { kind: 'orphanEvolvedFrom', pokemonId: 134, from: 133 },
      { kind: 'companionNotCaptured', pokemonId: 7 },
      { kind: 'futurePurchase', dateKey: '2026-12-11', item: 'water-stone' },
      { kind: 'unknownPurchase', dateKey: '2026-12-05', item: 'master-ball' },
      { kind: 'purchaseNotAffordable', dateKey: '2026-12-05', item: 'water-stone', price: 10 },
      { kind: 'unknownNature', pokemonId: 7, nature: 'grumpy' },
    ];
    const text = all.map((f) => describeFix(f, names));
    expect(text).toEqual([
      'Foi removido 1 dia do histórico com data depois de hoje.',
      'Foram removidos 3 dias do histórico com data depois de hoje.',
      'A evolução de Eevee em Vaporeon tem data depois de hoje e foi removida.',
      'O último dia de convivência estava depois de hoje e foi ajustado. Os dias já ganhos continuam.',
      'Um item que o app não conhece (moon-ball) foi tirado do dia 05/12.',
      'Squirtle não evolui em Vaporeon: essa evolução foi removida.',
      'Na evolução de Eevee em Vaporeon (03/12), Water Stone ainda não estava na mochila: o item não será descontado.',
      'Eevee volta a descoberto: só pode ser capturado de novo quando reaparecer como Pokémon do dia.',
      'Vaporeon continua capturado, mas sem a marca de que evoluiu de Eevee, porque essa evolução não está na cópia.',
      'Squirtle não estava capturado e deixou de ser o companheiro.',
      'A compra de Water Stone tem data depois de hoje e foi removida.',
      'A compra de um item que a loja não vende (master-ball) foi removida.',
      'A compra de Water Stone em 05/12 custou mais moedas do que havia até aquele dia e foi removida.',
      'A natureza de Squirtle (grumpy) não existe no app e será sorteada de novo.',
    ]);
  });
});
