import { describe, expect, it } from 'vitest';
import { evolutionContext, NO_COMPANION } from './companion';
import { EvolveError, evolveOptions, evolveOutcome, recaptureBlock } from './evolve';
import type { CollectionEntry, EvolutionEvent, HistoryEntry } from './models';
import { getIndexEntry } from './speciesIndex';

const caught = (pokemonId: number, extra: Partial<CollectionEntry> = {}): CollectionEntry => ({
  pokemonId,
  discoveredAt: '2026-12-01T10:00:00.000Z',
  captured: true,
  favorite: false,
  ...extra,
});
const met = (dateKey: string, pokemonId: number, extra: Partial<HistoryEntry> = {}) => ({
  dateKey,
  pokemonId,
  revealedAt: `${dateKey}T09:00:00`,
  late: false,
  ...extra,
});

const NOON = 12;
const ctxFor = (
  entry: CollectionEntry,
  collection: Record<number, CollectionEntry>,
  history: HistoryEntry[] = [],
  evolutions: EvolutionEvent[] = [],
  hour = NOON,
) => evolutionContext(entry, history, collection, getIndexEntry, hour, evolutions);

function evolve(
  entry: CollectionEntry,
  to: number,
  collection: Record<number, CollectionEntry>,
  history: HistoryEntry[] = [],
  companion = NO_COMPANION,
) {
  return evolveOutcome({
    userId: 'misty',
    entry,
    to,
    dateKey: '2026-12-10',
    ctx: ctxFor(entry, collection, history),
    collection,
    companion,
    lookup: getIndexEntry,
    now: new Date('2026-12-10T15:00:00.000Z'),
  });
}

describe('evolveOptions', () => {
  it('lists every branch, ready ones first, and blocks species already captured', () => {
    const eevee = caught(133, { gender: 'female' });
    const collection = { 133: eevee, 135: caught(135) };
    const history = [met('2026-12-01', 133, { item: 'water-stone' })];
    const options = evolveOptions(133, ctxFor(eevee, collection, history), collection);
    expect(options[0]!.evolution.to).toBe(134);
    expect(options[0]!.canEvolve).toBe(true);
    const jolteon = options.find((o) => o.evolution.to === 135)!;
    expect(jolteon.targetCaptured).toBe(true);
    expect(jolteon.canEvolve).toBe(false);
    // Already-captured targets come after the reachable ones.
    expect(options.findIndex((o) => o.targetCaptured)).toBeGreaterThan(
      options.findIndex((o) => !o.targetCaptured && o.path),
    );
  });

  it('keeps branches of the other gender, marked and at the end', () => {
    const kirlia = caught(281, { gender: 'female' });
    const options = evolveOptions(281, ctxFor(kirlia, { 281: kirlia }), { 281: kirlia });
    const gallade = options.at(-1)!;
    expect(gallade.evolution.to).toBe(475);
    expect(gallade.path).toBeUndefined();
    expect(gallade.onlyFor).toBe('male');
    expect(gallade.canEvolve).toBe(false);
  });
});

describe('evolveOutcome', () => {
  it('captures the new species and releases the previous one, spending the item', () => {
    const eevee = caught(133, { gender: 'female', nature: 'modest', bondDays: 4, favorite: true });
    const history = [met('2026-12-01', 133, { item: 'water-stone' })];
    const out = evolve(eevee, 134, { 133: eevee }, history);
    expect(out.event).toEqual({
      dateKey: '2026-12-10',
      from: 133,
      to: 134,
      item: 'water-stone',
      at: '2026-12-10T15:00:00.000Z',
    });
    const [previous, evolved] = out.entries;
    expect(previous).toEqual({
      pokemonId: 133,
      discoveredAt: eevee.discoveredAt,
      captured: false,
      favorite: true,
    });
    expect(evolved).toEqual({
      pokemonId: 134,
      discoveredAt: '2026-12-10T15:00:00.000Z',
      captured: true,
      favorite: false,
      gender: 'female',
      nature: 'modest',
      evolvedFrom: { pokemonId: 133, dateKey: '2026-12-10' },
    });
    expect(out.companion).toBeUndefined();
  });

  it('keeps the discovery date and favourite of a species already in the Pokédex', () => {
    const eevee = caught(133, { gender: 'male' });
    const vaporeon: CollectionEntry = { ...caught(134, { favorite: true }), captured: false };
    const history = [met('2026-12-01', 133, { item: 'water-stone' })];
    const [, evolved] = evolve(eevee, 134, { 133: eevee, 134: vaporeon }, history).entries;
    expect(evolved.discoveredAt).toBe(vaporeon.discoveredAt);
    expect(evolved.favorite).toBe(true);
    expect(evolved.gender).toBe('male');
  });

  it('spends no item when days alone are enough', () => {
    const bulbasaur = caught(1, { gender: 'male', bondDays: 3 });
    const out = evolve(bulbasaur, 2, { 1: bulbasaur });
    expect(out.event).toEqual({
      dateKey: '2026-12-10',
      from: 1,
      to: 2,
      at: '2026-12-10T15:00:00.000Z',
    });
    expect(out.entries[1].bondDays).toBeUndefined();
  });

  it('gives genderless and single-gender species their own gender', () => {
    const magnemite = caught(81, { bondDays: 5 });
    expect(evolve(magnemite, 82, { 81: magnemite }).entries[1].gender).toBeUndefined();
    const nidoranF = caught(29, { bondDays: 3 });
    expect(evolve(nidoranF, 30, { 29: nidoranF }).entries[1].gender).toBe('female');
  });

  it('moves the companion to the new species, keeping the day already counted', () => {
    const bulbasaur = caught(1, { gender: 'male', bondDays: 3 });
    const out = evolve(bulbasaur, 2, { 1: bulbasaur }, [], {
      pokemonId: 1,
      lastBondDay: '2026-12-10',
    });
    expect(out.companion).toEqual({ pokemonId: 2, lastBondDay: '2026-12-10' });
  });

  it('refuses what is not allowed', () => {
    const eevee = caught(133, { gender: 'female' });
    const history = [met('2026-12-01', 133, { item: 'water-stone' })];
    expect(() => evolve(eevee, 135, { 133: eevee }, history)).toThrow(EvolveError);
    expect(() => evolve(eevee, 1, { 133: eevee }, history)).toThrow(/não evolui/);
    expect(() => evolve(eevee, 134, { 133: eevee, 134: caught(134) }, history)).toThrow(/já tem/);
    const released = { ...eevee, captured: false };
    expect(() => evolve(released, 134, { 133: released }, history)).toThrow(/capturados/);
  });
});

describe('recaptureBlock', () => {
  const evolutions: EvolutionEvent[] = [{ dateKey: '2026-12-05', from: 133, to: 134 }];

  it('blocks a species the user evolved until it is met again on a later day', () => {
    const history = [met('2026-12-01', 133), met('2026-12-05', 133)];
    expect(recaptureBlock(133, history, evolutions)).toEqual(evolutions[0]);
    expect(recaptureBlock(133, [met('2026-12-06', 133, { late: true })], evolutions)).toBeTruthy();
    expect(recaptureBlock(133, [...history, met('2026-12-08', 133)], evolutions)).toBeUndefined();
  });

  it('uses the latest evolution and ignores other species', () => {
    const twice: EvolutionEvent[] = [...evolutions, { dateKey: '2026-12-09', from: 133, to: 135 }];
    expect(recaptureBlock(133, [met('2026-12-08', 133)], twice)).toEqual(twice[1]);
    expect(recaptureBlock(134, [], twice)).toBeUndefined();
  });
});
