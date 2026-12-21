import { describe, expect, it } from 'vitest';
import { NATURES, isNatureId, natureById, natureLabel, rollNature, tastesLabel } from './natures';

describe('natures', () => {
  it('has the 25 official natures, 5 of them neutral', () => {
    expect(NATURES).toHaveLength(25);
    expect(new Set(NATURES.map((n) => n.id)).size).toBe(25);
    expect(NATURES.filter((n) => !n.likes).map((n) => n.name)).toEqual([
      'Hardy',
      'Docile',
      'Serious',
      'Bashful',
      'Quirky',
    ]);
  });

  it('takes the tastes from the stats, by the official rule', () => {
    expect(natureById('adamant')).toMatchObject({ likes: 'spicy', dislikes: 'dry' });
    expect(natureById('modest')).toMatchObject({ likes: 'dry', dislikes: 'spicy' });
    expect(natureById('timid')).toMatchObject({ likes: 'sweet', dislikes: 'spicy' });
    expect(natureById('bold')).toMatchObject({ likes: 'sour', dislikes: 'spicy' });
    expect(natureById('calm')).toMatchObject({ likes: 'bitter', dislikes: 'spicy' });
    // Every flavor is liked by 4 natures and hated by 4.
    for (const flavor of ['spicy', 'dry', 'sweet', 'bitter', 'sour']) {
      expect(NATURES.filter((n) => n.likes === flavor)).toHaveLength(4);
      expect(NATURES.filter((n) => n.dislikes === flavor)).toHaveLength(4);
    }
  });

  it('rolls the same nature for the same seed, and every nature turns up', () => {
    expect(rollNature('misty:2026-12-01:7')).toBe(rollNature('misty:2026-12-01:7'));
    const seen = new Set(Array.from({ length: 2000 }, (_, i) => rollNature(`seed:${i}`)));
    expect(seen.size).toBe(25);
    expect([...seen].every(isNatureId)).toBe(true);
  });

  it('names the nature in Portuguese, agreeing with the gender', () => {
    const brave = natureById('brave')!;
    expect(natureLabel(brave, 'male')).toBe('Corajoso');
    expect(natureLabel(brave, 'female')).toBe('Corajosa');
    expect(natureLabel(brave, undefined)).toBe('Corajoso');
    expect(natureLabel(natureById('adamant')!, 'female')).toBe('Firme');
    expect(new Set(NATURES.map((n) => n.pt.female)).size).toBe(25);
  });

  it('describes the tastes in Portuguese', () => {
    expect(tastesLabel(natureById('adamant')!)).toBe('Gosta de picante · Não gosta de seco');
    expect(tastesLabel(natureById('hardy')!)).toBe('Sem preferência de sabor');
    expect(isNatureId('grumpy')).toBe(false);
    expect(natureById(undefined)).toBeUndefined();
  });
});
