import { describe, expect, it } from 'vitest';
import evolutionItems from '@/data/evolution-items.json';
import itemsPd from '@/data/i18n/items-pd-pt-BR.json';
import itemsPt from '@/data/i18n/items-pt-BR.json';
import { createTerms } from './terms';

const terms = createTerms({
  moves: {},
  abilities: {},
  movesPt: {},
  abilitiesPt: {},
  abilitiesDescPt: {},
  itemsPt: { 'metal-coat': { n: 'Revestimento Metálico', s: 'go' } },
  itemsEn: { 'metal-coat': { en: 'Metal Coat' }, 'fire-stone': { en: 'Fire Stone' } },
  itemsPd: {
    'metal-coat': { n: 'Casaco de Metal', d: 'Uma película de metal.' },
    'fire-stone': { n: 'Pedra do Fogo', d: 'Uma pedra quente.' },
  },
});

describe('item names', () => {
  it('prefers the official name, then ours (marked), then the English one', () => {
    expect(terms.item('metal-coat')).toEqual({ text: 'Revestimento Metálico', lang: 'pt-BR' });
    expect(terms.item('fire-stone')).toEqual({
      text: 'Pedra do Fogo',
      lang: 'pt-BR',
      translated: true,
    });
    expect(terms.item('moon-ball')).toEqual({ text: 'Moon Ball', lang: 'en' });
  });

  it('gives the English name and our description on the item page', () => {
    expect(terms.itemInfo('fire-stone')).toEqual({
      name: 'fire-stone',
      label: { text: 'Pedra do Fogo', lang: 'pt-BR', translated: true },
      english: 'Fire Stone',
      description: { text: 'Uma pedra quente.', lang: 'pt-BR' },
    });
    expect(terms.itemInfo('moon-ball').description).toBeNull();
  });
});

describe('item data', () => {
  const official = itemsPt as Record<string, unknown>;
  const ours = itemsPd as Record<string, { n?: string; d: string }>;

  it('describes every evolution item and names each one without an official name', () => {
    for (const item of Object.keys(evolutionItems)) {
      expect(ours[item]?.d, item).toMatch(/\.$/);
      expect(Boolean(official[item]) || Boolean(ours[item]?.n), item).toBe(true);
    }
  });

  it('never replaces an official name', () => {
    for (const [item, entry] of Object.entries(ours)) {
      if (official[item]) expect(entry.n, item).toBeUndefined();
    }
  });
});
