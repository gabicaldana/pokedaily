import { describe, expect, it } from 'vitest';
import { hashString, mulberry32, weightedPick } from './random';

describe('hashString', () => {
  it('is deterministic and sensitive to input', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
});

describe('mulberry32', () => {
  it('produces the same sequence for the same seed, within [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('weightedPick', () => {
  it('never picks zero-weight items', () => {
    const rng = mulberry32(1);
    for (let i = 0; i < 500; i++) {
      expect(weightedPick(['a', 'b'], (x) => (x === 'a' ? 0 : 1), rng)).toBe('b');
    }
  });

  it('respects relative weights', () => {
    const rng = mulberry32(7);
    const counts = { heavy: 0, light: 0 };
    for (let i = 0; i < 20_000; i++) {
      counts[weightedPick(['heavy', 'light'] as const, (x) => (x === 'heavy' ? 9 : 1), rng)]++;
    }
    expect(counts.heavy / 20_000).toBeCloseTo(0.9, 1);
  });

  it('throws when nothing can be picked', () => {
    expect(() => weightedPick([], () => 1, Math.random)).toThrow();
    expect(() => weightedPick([1], () => 0, Math.random)).toThrow();
  });
});
