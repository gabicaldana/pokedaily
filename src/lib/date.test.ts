import { describe, expect, it } from 'vitest';
import { isDateKey, toDateKey } from './date';

describe('toDateKey', () => {
  it('formats using local date parts with zero padding', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 11, 2, 0, 0))).toBe('2026-12-02');
  });
});

describe('isDateKey', () => {
  it('accepts valid dates and rejects invalid ones', () => {
    expect(isDateKey('2026-12-02')).toBe(true);
    expect(isDateKey('2024-02-29')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2026-1-2')).toBe(false);
    expect(isDateKey('hoje')).toBe(false);
  });
});
