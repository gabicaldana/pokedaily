import { describe, expect, it } from 'vitest';
import { excludedFromDraw } from './drawPool';
import type { EvolutionEvent, HistoryEntry } from './models';

const met = (dateKey: string, pokemonId: number): HistoryEntry => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T12:00:00`,
  late: false,
});

const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);

describe('excludedFromDraw', () => {
  it('leaves out Pokémon met on earlier days only', () => {
    const history = [
      met('2026-12-01', 133),
      { ...met('2026-12-02', 1), late: true },
      { dateKey: '2026-12-03', pokemonId: 4, revealedAt: null },
      met('2026-12-05', 25),
    ];
    expect(sorted(excludedFromDraw(history, [], '2026-12-05'))).toEqual([133]);
  });

  it('puts the previous form back and leaves the evolution out', () => {
    const history = [met('2026-12-01', 133)];
    const evolutions: EvolutionEvent[] = [{ dateKey: '2026-12-03', from: 133, to: 134 }];
    expect(sorted(excludedFromDraw(history, evolutions, '2026-12-03'))).toEqual([133]);
    expect(sorted(excludedFromDraw(history, evolutions, '2026-12-04'))).toEqual([134]);
  });

  it('handles a draw and its evolution on the same day, and meeting the form again', () => {
    const history = [met('2026-12-01', 133), met('2026-12-06', 133)];
    const evolutions: EvolutionEvent[] = [
      { dateKey: '2026-12-01', from: 133, to: 196 },
      { dateKey: '2026-12-08', from: 133, to: 197 },
    ];
    expect(sorted(excludedFromDraw(history, evolutions, '2026-12-02'))).toEqual([196]);
    expect(sorted(excludedFromDraw(history, evolutions, '2026-12-07'))).toEqual([133, 196]);
    expect(sorted(excludedFromDraw(history, evolutions, '2026-12-09'))).toEqual([196, 197]);
  });

  it('follows chains (Charmander → Charmeleon → Charizard)', () => {
    const history = [met('2026-12-01', 4)];
    const evolutions: EvolutionEvent[] = [
      { dateKey: '2026-12-03', from: 4, to: 5 },
      { dateKey: '2026-12-09', from: 5, to: 6 },
    ];
    expect(sorted(excludedFromDraw(history, evolutions, '2026-12-10'))).toEqual([6]);
  });
});
