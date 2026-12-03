import { TYPE_LABELS } from '@/lib/i18n';
import { formatPokemonName } from '@/lib/format';
import { isPokemonType, type EvolutionCondition, type EvolutionNode } from './models';

/** Resolves item and move slugs to display names (official PT-BR when available). */
export interface TermLookup {
  item(name: string): string;
  move(name: string): string;
}

const typeLabel = (t: string) => (isPokemonType(t) ? TYPE_LABELS[t] : t);

const TIME: Record<string, string> = { day: 'de dia', night: 'à noite', dusk: 'ao anoitecer' };

/** Main action that triggers the evolution. */
function action(c: EvolutionCondition, terms: TermLookup): string {
  switch (c.trigger) {
    case 'level-up':
      return c.minLevel ? `Nível ${c.minLevel}` : 'Subir de nível';
    case 'use-item':
      return c.item ? `Usar ${terms.item(c.item)}` : 'Usar um item';
    case 'trade':
      if (c.tradeSpecies) return `Troca por ${formatPokemonName(c.tradeSpecies)}`;
      return c.heldItem ? `Troca segurando ${terms.item(c.heldItem)}` : 'Troca';
    case 'shed':
      return 'Nível 20 com espaço livre na equipe e uma Poké Bola';
    case 'spin':
      return 'Girar o personagem segurando um doce';
    case 'three-critical-hits':
      return 'Acertar 3 golpes críticos em uma batalha';
    case 'take-damage':
      return c.minDamageTaken ? `Sofrer ${c.minDamageTaken} de dano` : 'Sofrer dano';
    case 'recoil-damage':
      return c.minDamageTaken
        ? `Sofrer ${c.minDamageTaken} de dano de recuo`
        : 'Sofrer dano de recuo';
    case 'agile-style-move':
    case 'strong-style-move':
    case 'use-move': {
      const move = c.usedMove ? terms.move(c.usedMove) : 'um golpe';
      return c.minMoveCount ? `Usar ${move} ${c.minMoveCount} vezes` : `Usar ${move}`;
    }
    case 'gimmighoul-coins':
      return 'Juntar 999 moedas de Gimmighoul';
    case 'three-defeated-bisharp':
      return 'Derrotar 3 Bisharp que lideram bandos';
    default:
      return 'Condição especial';
  }
}

/** Extra requirements, appended after the action. */
function modifiers(c: EvolutionCondition, terms: TermLookup): string[] {
  const out: string[] = [];
  if (c.trigger !== 'trade' && c.heldItem) out.push(`segurando ${terms.item(c.heldItem)}`);
  if (c.minHappiness) out.push('com amizade alta');
  if (c.minAffection) out.push('com afeto alto');
  if (c.minBeauty) out.push('com beleza alta');
  if (c.knownMove) out.push(`conhecendo ${terms.move(c.knownMove)}`);
  if (c.knownMoveType) out.push(`conhecendo um golpe do tipo ${typeLabel(c.knownMoveType)}`);
  if (c.partySpecies) out.push(`com ${formatPokemonName(c.partySpecies)} na equipe`);
  if (c.partyType) out.push(`com um Pokémon do tipo ${typeLabel(c.partyType)} na equipe`);
  if (c.relativeStats === 1) out.push('com Ataque maior que Defesa');
  if (c.relativeStats === 0) out.push('com Ataque igual à Defesa');
  if (c.relativeStats === -1) out.push('com Ataque menor que Defesa');
  if (c.gender === 1) out.push('(fêmea)');
  if (c.gender === 2) out.push('(macho)');
  if (TIME[c.timeOfDay]) out.push(TIME[c.timeOfDay]!);
  if (c.needsRain) out.push('com chuva');
  if (c.upsideDown) out.push('com o console de cabeça para baixo');
  if (c.nearSpecialRock) out.push('perto de uma rocha especial');
  else if (c.location) out.push('em um local especial');
  if (c.minSteps) out.push(`após andar ${c.minSteps} passos junto`);
  if (c.needsMultiplayer) out.push('no modo multijogador');
  return out;
}

export function describeCondition(c: EvolutionCondition, terms: TermLookup): string {
  return [action(c, terms), ...modifiers(c, terms)].join(' ');
}

/** Distinct descriptions for a stage (several games can share the same method). */
export function describeConditions(
  conditions: readonly EvolutionCondition[],
  terms: TermLookup,
): string[] {
  return [...new Set(conditions.map((c) => describeCondition(c, terms)))];
}

export interface EvolutionStep {
  node: EvolutionNode;
  depth: number;
  parent: EvolutionNode | null;
}

/** Flattens the tree depth-first, so it can be drawn as an indented list. */
export function flattenChain(root: EvolutionNode): EvolutionStep[] {
  const out: EvolutionStep[] = [];
  const walk = (node: EvolutionNode, depth: number, parent: EvolutionNode | null) => {
    out.push({ node, depth, parent });
    node.children.forEach((child) => walk(child, depth + 1, node));
  };
  walk(root, 0, null);
  return out;
}
