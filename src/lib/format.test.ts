import { describe, expect, it } from 'vitest';
import { cleanFlavorText } from './format';

describe('cleanFlavorText', () => {
  it('normalises old all-caps names but keeps short abbreviations', () => {
    expect(cleanFlavorText('When PIKACHU finds a\nBERRY,\fit uses HP. POKéMON')).toBe(
      'When Pikachu finds a Berry, it uses HP. Pokémon',
    );
  });
});
