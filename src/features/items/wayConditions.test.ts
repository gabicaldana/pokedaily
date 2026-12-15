import { describe, expect, it } from 'vitest';
import { speciesName } from '@/domain/speciesIndex';
import { hiddenWaysLabel, wayConditions } from './wayConditions';

describe('wayConditions', () => {
  it('says "Na hora" when the item works at once', () => {
    expect(wayConditions({ days: 0, item: 'fire-stone' }, new Set())).toEqual(['Na hora']);
  });

  it('lists days, time of day and gender', () => {
    expect(
      wayConditions({ days: 3, item: 'oval-stone', time: 'day', gender: 'female' }, new Set()),
    ).toEqual(['3 dias como companheiro', 'De dia (6h às 18h)', 'Só fêmeas']);
    expect(wayConditions({ days: 1, item: 'x', gender: 'male' }, new Set())).toEqual([
      '1 dia como companheiro',
      'Só machos',
    ]);
  });

  it('hides an undiscovered species behind its number', () => {
    expect(wayConditions({ days: 0, item: 'x', owns: 223 }, new Set())).toEqual([
      'Na hora',
      'Ter #0223 capturado',
    ]);
    expect(wayConditions({ days: 0, item: 'x', owns: 223 }, new Set([223]))).toEqual([
      'Na hora',
      `Ter ${speciesName(223)} capturado`,
    ]);
  });

  it('names the type for type conditions', () => {
    expect(wayConditions({ days: 0, item: 'x', ownsType: 'dark' }, new Set())).toEqual([
      'Na hora',
      'Ter um Pokémon do tipo Sombrio capturado',
    ]);
  });
});

describe('hiddenWaysLabel', () => {
  it('counts the ways with two unknown species', () => {
    expect(hiddenWaysLabel(5, true)).toBe(
      'E mais 5 evoluções com Pokémon que você ainda não descobriu.',
    );
    expect(hiddenWaysLabel(1, false)).toBe('1 evolução com Pokémon que você ainda não descobriu.');
  });
});
