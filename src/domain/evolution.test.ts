import { describe, expect, it } from 'vitest';
import { describeCondition, describeConditions, flattenChain } from './evolution';
import type { EvolutionCondition, EvolutionNode } from './models';

const terms = {
  item: (n: string) =>
    ({ 'thunder-stone': 'Pedra do Trovão', 'metal-coat': 'Revestimento Metálico' })[n] ?? n,
  move: (n: string) => n,
};

const base: EvolutionCondition = {
  trigger: 'level-up',
  minLevel: null,
  item: null,
  heldItem: null,
  knownMove: null,
  knownMoveType: null,
  minHappiness: null,
  minAffection: null,
  minBeauty: null,
  timeOfDay: '',
  gender: null,
  location: null,
  needsRain: false,
  upsideDown: false,
  partySpecies: null,
  partyType: null,
  tradeSpecies: null,
  relativeStats: null,
  usedMove: null,
  minMoveCount: null,
  minSteps: null,
  minDamageTaken: null,
  nearSpecialRock: false,
  needsMultiplayer: false,
};

describe('describeCondition', () => {
  it('describes common methods in Portuguese', () => {
    expect(describeCondition({ ...base, minLevel: 16 }, terms)).toBe('Nível 16');
    expect(describeCondition({ ...base, trigger: 'use-item', item: 'thunder-stone' }, terms)).toBe(
      'Usar Pedra do Trovão',
    );
    expect(describeCondition({ ...base, trigger: 'trade', heldItem: 'metal-coat' }, terms)).toBe(
      'Troca segurando Revestimento Metálico',
    );
    expect(describeCondition({ ...base, minHappiness: 160, timeOfDay: 'night' }, terms)).toBe(
      'Subir de nível com amizade alta à noite',
    );
    expect(describeCondition({ ...base, minHappiness: 160, knownMoveType: 'fairy' }, terms)).toBe(
      'Subir de nível com amizade alta conhecendo um golpe do tipo Fada',
    );
  });

  it('dedupes identical methods from different games', () => {
    const c = { ...base, trigger: 'use-item', item: 'thunder-stone' };
    expect(describeConditions([c, c], terms)).toEqual(['Usar Pedra do Trovão']);
  });
});

describe('flattenChain', () => {
  it('walks branches depth-first', () => {
    const node = (name: string, children: EvolutionNode[] = []): EvolutionNode => ({
      speciesId: 0,
      name,
      conditions: [],
      children,
    });
    const chain = node('oddish', [node('gloom', [node('vileplume'), node('bellossom')])]);
    expect(flattenChain(chain).map((s) => `${s.depth}:${s.node.name}`)).toEqual([
      '0:oddish',
      '1:gloom',
      '2:vileplume',
      '2:bellossom',
    ]);
  });
});
