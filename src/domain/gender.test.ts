import { describe, expect, it } from 'vitest';
import { captureSeed, rollGender } from './gender';

describe('rollGender', () => {
  it('follows fixed ratios', () => {
    expect(rollGender(-1, 'x')).toBeUndefined();
    expect(rollGender(0, 'x')).toBe('male');
    expect(rollGender(8, 'x')).toBe('female');
  });

  it('is deterministic', () => {
    const seed = captureSeed('misty', '2026-12-08', 281);
    expect(rollGender(4, seed)).toBe(rollGender(4, seed));
  });

  it('matches the official ratio (Eevee: 1 in 8 female)', () => {
    const n = 8000;
    let female = 0;
    for (let i = 0; i < n; i++) if (rollGender(1, `u${i}`) === 'female') female++;
    expect(female / n).toBeGreaterThan(0.1);
    expect(female / n).toBeLessThan(0.15);
  });
});
