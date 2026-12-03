import { describe, expect, it } from 'vitest';
import { attackMultiplier, defensiveMatchups } from './typeChart';

describe('typeChart', () => {
  it('combines dual types', () => {
    expect(attackMultiplier('ice', ['grass', 'flying'])).toBe(4);
    expect(attackMultiplier('electric', ['water', 'ground'])).toBe(0);
    expect(attackMultiplier('fire', ['water', 'rock'])).toBe(0.25);
  });

  it('lists Charizard matchups', () => {
    const m = defensiveMatchups(['fire', 'flying']);
    expect(m.weak[0]).toEqual({ type: 'rock', multiplier: 4 });
    expect(m.weak.map((w) => w.type).sort()).toEqual(['electric', 'rock', 'water']);
    expect(m.immune).toEqual(['ground']);
    expect(m.resist.find((r) => r.type === 'grass')?.multiplier).toBe(0.25);
  });

  it('gives Normal/Ghost three immunities', () => {
    expect(defensiveMatchups(['normal', 'ghost']).immune.sort()).toEqual([
      'fighting',
      'ghost',
      'normal',
    ]);
  });
});
