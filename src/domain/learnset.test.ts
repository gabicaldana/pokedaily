import { describe, expect, it } from 'vitest';
import { GAMES } from './games';
import { defaultGame, gamesWithMoves, movesForGame } from './learnset';
import type { LearnsetEntry } from './models';

const e = (move: string, versionGroup: string, method: string, level = 0): LearnsetEntry => ({
  move,
  versionGroup,
  method,
  level,
});

const learnset = [
  e('thunderbolt', 'champions', 'train'),
  e('thunder-shock', 'scarlet-violet', 'level-up', 1),
  e('thunderbolt', 'scarlet-violet', 'level-up', 36),
  e('thunderbolt', 'the-indigo-disk', 'machine'),
  e('volt-tackle', 'the-teal-mask', 'egg'),
  e('thunder-shock', 'red-blue', 'level-up', 1),
];

describe('learnset', () => {
  it('lists games newest first and defaults to one with level-up data', () => {
    expect(gamesWithMoves(learnset).map((g) => g.id)).toEqual([
      'champions',
      'scarlet-violet',
      'red-blue',
    ]);
    expect(defaultGame(learnset)?.id).toBe('scarlet-violet');
  });

  it('merges DLC version groups into the base game', () => {
    const sv = GAMES.find((g) => g.id === 'scarlet-violet')!;
    expect(movesForGame(learnset, sv)).toEqual([
      { move: 'thunderbolt', method: 'machine', level: 0 },
      { move: 'volt-tackle', method: 'egg', level: 0 },
      { move: 'thunder-shock', method: 'level-up', level: 1 },
      { move: 'thunderbolt', method: 'level-up', level: 36 },
    ]);
  });
});
