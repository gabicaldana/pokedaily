import { describe, expect, it } from 'vitest';
import { captureOutcome } from './capture';
import { captureSeed, rollGender } from './gender';
import { rollItemDrop } from './items';
import type { CollectionEntry, HistoryEntry } from './models';

const eevee = { genderRate: 1, types: ['normal'] };
const entry: CollectionEntry = {
  pokemonId: 133,
  discoveredAt: '2026-12-01T10:00:00.000Z',
  captured: false,
  favorite: false,
};
const met = (dateKey: string, extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  dateKey,
  pokemonId: 133,
  revealedAt: `${dateKey}T12:00:00`,
  late: false,
  ...extra,
});

/** A user whose capture on 2026-12-01 brings an item (found by scanning seeds). */
const lucky = Array.from({ length: 50 }, (_, i) => `u${i}`).find(
  (u) => rollItemDrop(u, '2026-12-01', ['normal']) !== null,
)!;

describe('captureOutcome', () => {
  it('captures with the gender rolled for the day it was met', () => {
    const out = captureOutcome('ash', entry, [met('2026-12-01')], eevee);
    expect(out.entry.captured).toBe(true);
    expect(out.gender).toBe(rollGender(1, captureSeed('ash', '2026-12-01', 133)));
    expect(out.entry.gender).toBe(out.gender);
  });

  it('records the item roll on the day, once', () => {
    const out = captureOutcome(lucky, entry, [met('2026-12-01')], eevee);
    expect(out.item).toBe(rollItemDrop(lucky, '2026-12-01', ['normal']));
    expect(out.day).toEqual(met('2026-12-01', { item: out.item }));

    const again = captureOutcome(lucky, out.entry, [out.day!], eevee);
    expect(again.item).toBeNull();
    expect(again.day).toBeUndefined();
    expect(again.gender).toBe(out.gender);
  });

  it('records "no item" too, so it is never rolled again', () => {
    const unlucky = Array.from({ length: 50 }, (_, i) => `v${i}`).find(
      (u) => rollItemDrop(u, '2026-12-01', ['normal']) === null,
    )!;
    const out = captureOutcome(unlucky, entry, [met('2026-12-01')], eevee);
    expect(out.day?.item).toBeNull();
  });

  it('uses the latest encounter and ignores days not met on time', () => {
    const history = [
      met('2026-12-01', { item: null }),
      met('2026-12-09'),
      met('2026-12-12', { late: true }),
    ];
    const out = captureOutcome('ash', entry, history, eevee);
    expect(out.day?.dateKey).toBe('2026-12-09');
    expect(out.gender).toBe(rollGender(1, captureSeed('ash', '2026-12-09', 133)));
  });

  it('gives no gender to genderless species and no item without an encounter', () => {
    const out = captureOutcome('ash', entry, [], { genderRate: -1, types: ['normal'] });
    expect(out.gender).toBeUndefined();
    expect(out.entry).not.toHaveProperty('gender');
    expect(out.item).toBeNull();
  });
});
