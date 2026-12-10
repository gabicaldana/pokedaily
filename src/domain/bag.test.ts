import { describe, expect, it } from 'vitest';
import { bagFrom } from './bag';
import type { HistoryEntry } from './models';

const day = (dateKey: string, item?: string | null): HistoryEntry => ({
  dateKey,
  pokemonId: 1,
  revealedAt: null,
  ...(item !== undefined ? { item } : {}),
});

describe('bagFrom', () => {
  it('counts items received and subtracts the ones spent', () => {
    const history = [
      day('2026-12-01', 'fire-stone'),
      day('2026-12-02', null),
      day('2026-12-03'),
      day('2026-12-04', 'fire-stone'),
      day('2026-12-05', 'moon-stone'),
    ];
    expect(bagFrom(history)).toEqual({ 'fire-stone': 2, 'moon-stone': 1 });
    expect(
      bagFrom(history, [
        { dateKey: '2026-12-06', from: 133, to: 136, item: 'fire-stone' },
        { dateKey: '2026-12-06', from: 30, to: 31, item: 'moon-stone' },
        { dateKey: '2026-12-07', from: 1, to: 2 },
      ]),
    ).toEqual({ 'fire-stone': 1 });
  });
});
