import { describe, expect, it } from 'vitest';
import { regionOfGeneration, resolveHabitat } from './habitat';

describe('resolveHabitat', () => {
  it('uses the official habitat when available', () => {
    expect(resolveHabitat('forest', ['electric'])).toEqual({ biome: 'forest', official: true });
  });

  it('infers from types by priority when there is no habitat', () => {
    expect(resolveHabitat(null, ['normal', 'flying'])).toEqual({ biome: 'sky', official: false });
    expect(resolveHabitat(null, ['water', 'flying']).biome).toBe('sea');
    expect(resolveHabitat(null, ['dark', 'psychic']).biome).toBe('night');
    expect(resolveHabitat(null, []).biome).toBe('grassland');
  });

  it('ignores unknown habitat names', () => {
    expect(resolveHabitat('moon', ['ice'])).toEqual({ biome: 'snow', official: false });
  });
});

describe('regionOfGeneration', () => {
  it('maps generations to regions', () => {
    expect(regionOfGeneration(1)).toBe('Kanto');
    expect(regionOfGeneration(9)).toBe('Paldea');
    expect(regionOfGeneration(42)).toBeNull();
  });
});
