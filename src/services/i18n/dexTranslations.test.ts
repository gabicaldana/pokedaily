import { describe, expect, it } from 'vitest';
import { bucketFile, localizeGameEntries } from './dexTranslations';

describe('localizeGameEntries', () => {
  it('maps species to 50-species buckets', () => {
    expect(bucketFile(1)).toMatch(/\/00\.json$/);
    expect(bucketFile(50)).toMatch(/\/00\.json$/);
    expect(bucketFile(51)).toMatch(/\/01\.json$/);
  });

  it('replaces English texts and keeps the original', async () => {
    const [red, unknown] = await localizeGameEntries(25, [
      { version: 'red', text: 'When several of these Pokémon gather…', lang: 'en' },
      { version: 'not-a-game', text: 'x', lang: 'en' },
    ]);
    expect(red?.lang).toBe('pt-BR');
    expect(red?.original).toBe('When several of these Pokémon gather…');
    expect(red?.text).not.toBe(red?.original);
    expect(unknown).toEqual({ version: 'not-a-game', text: 'x', lang: 'en' });
  });
});
