import { describe, expect, it } from 'vitest';
import { flickerKeyframes, flickerTimes } from './flicker';

describe('flicker', () => {
  it('swaps faster and faster, an odd number of times, inside the window', () => {
    const times = flickerTimes(1100, 4100);
    expect(times.length % 2).toBe(1);
    expect(times[0]).toBe(1580);
    expect(times.at(-1)!).toBeLessThanOrEqual(4100);
    const gaps = times.slice(1).map((t, i) => t - times[i]!);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeLessThanOrEqual(gaps[i - 1]!);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(60);
  });

  it('ends with the new species showing', () => {
    const times = flickerTimes(1100, 4100);
    const from = flickerKeyframes(times, 5000, true);
    const to = flickerKeyframes(times, 5000, false);
    expect(from[0]!.opacity).toBe(1);
    expect(from.at(-1)!.opacity).toBe(0);
    expect(to.at(-1)!.opacity).toBe(1);
    const offsets = from.map((f) => f.offset as number);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });
});
