import type { Requirement } from '@/domain/evolutionRules';
import { speciesName } from '@/domain/speciesIndex';
import { formatDexNumber } from '@/lib/format';
import { TIME_OF_DAY_LABELS, TYPE_LABELS } from '@/lib/i18n';

/** What else a way asks besides the item, in words. */
export function wayConditions(req: Requirement, known: ReadonlySet<number>): string[] {
  const out: string[] = [];
  out.push(
    req.days === 0 ? 'Na hora' : `${req.days} ${req.days === 1 ? 'dia' : 'dias'} como companheiro`,
  );
  if (req.time) out.push(TIME_OF_DAY_LABELS[req.time]);
  if (req.gender) out.push(req.gender === 'male' ? 'Só machos' : 'Só fêmeas');
  if (req.owns !== undefined) {
    const id = req.owns;
    out.push(`Ter ${known.has(id) ? speciesName(id) : formatDexNumber(id)} capturado`);
  }
  if (req.ownsType) out.push(`Ter um Pokémon do tipo ${TYPE_LABELS[req.ownsType]} capturado`);
  return out;
}

/** "E mais 5 evoluções com Pokémon que você ainda não descobriu." */
export function hiddenWaysLabel(count: number, more: boolean): string {
  const ways = count === 1 ? '1 evolução' : `${count} evoluções`;
  return `${more ? 'E mais ' : ''}${ways} com Pokémon que você ainda não descobriu.`;
}
