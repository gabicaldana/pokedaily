import type { PixelIconName } from '@/components/ui/PixelIcon';
import { COLOR_LABELS, EGG_GROUP_LABELS, HABITAT_LABELS, STAT_LABELS } from '@/lib/i18n';
import { formatPokemonName } from '@/lib/format';
import type { Pokemon, Species } from './models';

export interface Curiosity {
  id: string;
  icon: PixelIconName;
  text: string;
}

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const int = new Intl.NumberFormat('pt-BR');
const dec = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function weightComparison(kg: number): string | null {
  if (kg < 1) return `Pesa só ${dec.format(kg)} kg, menos que um pacote de arroz!`;
  if (kg >= 900) return `Com ${int.format(kg)} kg, é mais pesado que um carro popular.`;
  if (kg >= 300) return `Com ${int.format(kg)} kg, pesa mais que um piano de cauda.`;
  if (kg >= 100) return `Com ${int.format(kg)} kg, pesa mais que um adulto humano.`;
  return null;
}

function heightComparison(m: number): string | null {
  if (m <= 0.3) return `Mede apenas ${dec.format(m)} m e cabe na palma da mão!`;
  if (m >= 5) return `Com ${dec.format(m)} m de altura, é mais alto que uma girafa.`;
  if (m >= 2.2) return `Com ${dec.format(m)} m, é mais alto que uma porta.`;
  return null;
}

function genderFact(rate: number): string {
  if (rate === -1) return 'Não possui gênero definido.';
  if (rate === 0) return 'Todos os exemplares conhecidos são machos.';
  if (rate === 8) return 'Todos os exemplares conhecidos são fêmeas.';
  return `Cerca de ${pct.format(rate / 8)} dos exemplares são fêmeas.`;
}

/**
 * Builds short, data-driven fun facts in Portuguese. Order reflects priority:
 * the most surprising/specific facts come first; callers usually show the first few.
 */
export function buildCuriosities(pokemon: Pokemon, species: Species): Curiosity[] {
  const facts: Curiosity[] = [];

  if (species.mythical) {
    facts.push({
      id: 'mythical',
      icon: 'sparkles',
      text: 'É um Pokémon mítico, raríssimo de encontrar!',
    });
  } else if (species.legendary) {
    facts.push({
      id: 'legendary',
      icon: 'crown',
      text: 'É um Pokémon lendário, cercado de mistérios.',
    });
  }

  if (species.baby) {
    facts.push({ id: 'baby', icon: 'egg', text: 'É um Pokémon bebê, que só nasce de ovos.' });
  }

  const weight = weightComparison(pokemon.weightHg / 10);
  const height = heightComparison(pokemon.heightDm / 10);
  if (weight) facts.push({ id: 'weight', icon: 'weight', text: weight });
  if (height) facts.push({ id: 'height', icon: 'ruler', text: height });

  const best = [...pokemon.stats].sort((a, b) => b.base - a.base)[0];
  if (best) {
    facts.push({
      id: 'best-stat',
      icon: 'bolt',
      text: `Seu ponto forte é ${STAT_LABELS[best.name]}, com valor base ${best.base}.`,
    });
  }

  facts.push({
    id: 'capture',
    icon: 'target',
    text:
      species.captureRate <= 45
        ? `É difícil de capturar: taxa de captura de apenas ${species.captureRate} em 255.`
        : species.captureRate >= 190
          ? `É fácil de capturar: taxa de captura de ${species.captureRate} em 255.`
          : `Tem taxa de captura de ${species.captureRate} em 255, nem fácil nem impossível.`,
  });

  const habitat = species.habitat ? HABITAT_LABELS[species.habitat] : undefined;
  if (habitat) facts.push({ id: 'habitat', icon: 'pin', text: `Costuma viver em ${habitat}.` });

  facts.push({ id: 'gender', icon: 'heart', text: genderFact(species.genderRate) });

  if (species.evolvesFrom) {
    facts.push({
      id: 'evolves-from',
      icon: 'sprout',
      text: `Evolui a partir de ${formatPokemonName(species.evolvesFrom)}.`,
    });
  }

  const laysEggs = !species.eggGroups.includes('no-eggs');
  if (species.hatchCounter !== null && laysEggs) {
    const steps = (species.hatchCounter + 1) * 255;
    facts.push({
      id: 'hatch',
      icon: 'egg',
      text: `Seu ovo leva cerca de ${int.format(steps)} passos para chocar.`,
    });
  }

  const groups = species.eggGroups.map((g) => EGG_GROUP_LABELS[g] ?? g);
  if (groups.length && laysEggs) {
    facts.push({
      id: 'egg-groups',
      icon: 'basket',
      text: `Pertence ${groups.length > 1 ? 'aos grupos de ovo' : 'ao grupo de ovo'} ${groups.join(' e ')}.`,
    });
  }

  const color = COLOR_LABELS[species.color];
  if (color) {
    facts.push({
      id: 'color',
      icon: 'palette',
      text: `Na Pokédex, é classificado como um Pokémon ${color}.`,
    });
  }

  return facts;
}
