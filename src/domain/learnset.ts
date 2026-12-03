import { GAMES, gameOfVersionGroup, type Game } from './games';
import type { LearnsetEntry } from './models';

export type MoveMethod = 'level-up' | 'machine' | 'egg' | 'tutor' | 'other';

export const MOVE_METHODS: readonly MoveMethod[] = ['level-up', 'machine', 'egg', 'tutor', 'other'];

export interface LearnedMove {
  move: string;
  method: MoveMethod;
  /** Level for level-up moves (0 = learned when evolving). */
  level: number;
}

const toMethod = (m: string): MoveMethod =>
  m === 'level-up' || m === 'machine' || m === 'egg' || m === 'tutor' ? m : 'other';

/** Games (newest first) in which this Pokémon learns at least one move. */
export function gamesWithMoves(learnset: readonly LearnsetEntry[]): Game[] {
  const present = new Set(learnset.map((e) => gameOfVersionGroup(e.versionGroup)?.id));
  return GAMES.filter((g) => present.has(g.id));
}

/** The newest game with level-up data (more informative than e.g. Champions' flat list). */
export function defaultGame(learnset: readonly LearnsetEntry[]): Game | undefined {
  const games = gamesWithMoves(learnset);
  const withLevels = new Set(
    learnset
      .filter((e) => e.method === 'level-up')
      .map((e) => gameOfVersionGroup(e.versionGroup)?.id),
  );
  return games.find((g) => withLevels.has(g.id)) ?? games[0];
}

/**
 * Moves learned in one game, merging its version groups (base game + DLCs).
 * One row per (move, method); level-up keeps the lowest level. Level-up moves are
 * sorted by level, the rest alphabetically by slug (the UI re-sorts by label).
 */
export function movesForGame(learnset: readonly LearnsetEntry[], game: Game): LearnedMove[] {
  const groups = new Set(game.versionGroups);
  const rows = new Map<string, LearnedMove>();
  for (const e of learnset) {
    if (!groups.has(e.versionGroup)) continue;
    const method = toMethod(e.method);
    const key = `${method}:${e.move}`;
    const prev = rows.get(key);
    if (!prev || e.level < prev.level) rows.set(key, { move: e.move, method, level: e.level });
  }
  // Level-up rows also listed elsewhere (e.g. "reminder") don't need a second entry.
  const levelUp = new Set(
    [...rows.values()].filter((r) => r.method === 'level-up').map((r) => r.move),
  );
  return [...rows.values()]
    .filter((r) => r.method !== 'other' || !levelUp.has(r.move))
    .sort((a, b) => a.level - b.level || a.move.localeCompare(b.move));
}
