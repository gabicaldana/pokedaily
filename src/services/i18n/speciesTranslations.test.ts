import { describe, expect, it } from 'vitest';
import type { Species } from '@/domain/models';
import { localizeSpecies } from './speciesTranslations';

const base = {
  id: 25,
  name: 'pikachu',
  category: { text: 'Mouse Pokémon', lang: 'en' },
  flavorText: { text: 'It has small electric sacs…', lang: 'en' },
} as Species;

describe('localizeSpecies', () => {
  it('replaces English texts with the PT-BR translation', async () => {
    const s = await localizeSpecies(base);
    expect(s.category).toEqual({ text: 'Pokémon Rato', lang: 'pt-BR', translated: true });
    expect(s.flavorText?.lang).toBe('pt-BR');
    expect(s.flavorText?.text).toMatch(/bochechas/);
  });

  it('keeps official Portuguese texts untouched', async () => {
    const official = { ...base, flavorText: { text: 'Texto oficial', lang: 'pt-BR' } };
    expect((await localizeSpecies(official)).flavorText).toEqual(official.flavorText);
  });
});
