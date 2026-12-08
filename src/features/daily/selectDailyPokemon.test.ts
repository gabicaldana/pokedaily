import { describe, expect, it } from 'vitest';
import type { SpeciesIndexEntry } from '@/domain/models';
import { speciesIndex } from '@/domain/speciesIndex';
import { selectDailyPokemon } from './selectDailyPokemon';

const entry = (id: number, captureRate: number, legendary = false): SpeciesIndexEntry => ({
  id,
  name: `p${id}`,
  captureRate,
  genderRate: 4,
  legendary,
  mythical: false,
  generation: 1,
  types: ['normal'],
});

describe('selectDailyPokemon', () => {
  it('is deterministic for the same user and day', () => {
    const input = { userId: 'ash', dateKey: '2026-12-02', index: speciesIndex };
    const first = selectDailyPokemon(input);
    for (let i = 0; i < 10; i++) expect(selectDailyPokemon(input)).toBe(first);
  });

  it('varies across users and across days', () => {
    const byUser = new Set(
      Array.from({ length: 30 }, (_, i) =>
        selectDailyPokemon({ userId: `user-${i}`, dateKey: '2026-12-02', index: speciesIndex }),
      ),
    );
    const byDay = new Set(
      Array.from({ length: 30 }, (_, i) =>
        selectDailyPokemon({
          userId: 'ash',
          dateKey: `2026-01-${String(i + 1).padStart(2, '0')}`,
          index: speciesIndex,
        }),
      ),
    );
    expect(byUser.size).toBeGreaterThan(20);
    expect(byDay.size).toBeGreaterThan(20);
  });

  it('weights picks by capture rate (common ≫ rare ≫ legendary)', () => {
    const index = [entry(1, 255), entry(2, 45), entry(3, 3, true)];
    const counts = new Map<number, number>();
    const N = 20_000;
    for (let i = 0; i < N; i++) {
      const id = selectDailyPokemon({ userId: `u${i}`, dateKey: '2026-12-02', index });
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const total = 255 + 45 + 3 * 0.25;
    expect((counts.get(1) ?? 0) / N).toBeCloseTo(255 / total, 1);
    expect((counts.get(2) ?? 0) / N).toBeCloseTo(45 / total, 1);
    expect(counts.get(3) ?? 0).toBeLessThan(N * 0.01);
  });

  it('skips excluded ids and restarts the cycle when everything was seen', () => {
    const index = [entry(1, 255), entry(2, 255)];
    expect(
      selectDailyPokemon({ userId: 'a', dateKey: '2026-12-02', index, excludeIds: new Set([1]) }),
    ).toBe(2);
    const all = selectDailyPokemon({
      userId: 'a',
      dateKey: '2026-12-02',
      index,
      excludeIds: new Set([1, 2]),
    });
    expect([1, 2]).toContain(all);
  });
});
