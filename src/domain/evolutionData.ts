/**
 * Shape of src/data/evolutions.json, written by scripts/build-evolutions.ts.
 * No path aliases here: the build script imports this file too.
 */

/** Normalized official requirement. Absent fields don't apply. */
export interface EvolutionWay {
  /** level: levelling up (any level, or `level`+); item: using `item`; trade; other: see `special`. */
  trigger: 'level' | 'item' | 'trade' | 'other';
  level?: number;
  /** Needs high friendship or affection. */
  friendship?: true;
  item?: string;
  /** Item the Pokémon must hold (level-up or trade). */
  held?: string;
  time?: 'day' | 'night' | 'dusk';
  gender?: 'female' | 'male';
  /** Must know this move. */
  move?: string;
  /** Must know a move of this type. */
  moveType?: string;
  /**
   * Requirements with no general rule, as short codes: the trigger itself when it's
   * unusual ("shed", "spin", "use-move:rage-fist:20"...) and extra conditions
   * ("rain", "upside-down", "party:remoraid", "stats:>", "location"...).
   */
  special?: string[];
}

export interface EvolutionRow {
  from: number;
  to: number;
  /** Alternatives: meeting any one of them is enough. */
  ways: EvolutionWay[];
  /** Only a regional form evolves this way (e.g. Galarian Farfetch'd into Sirfetch'd). */
  regional?: true;
}
