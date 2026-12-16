import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { awayIds } from '@/domain/missions';
import { speciesName } from '@/domain/speciesIndex';
import { useMissions } from '@/features/collection/queries';
import { bondDaysLabel } from '@/lib/i18n';
import { useSkin } from '@/theme/useSkin';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { useChooseCompanion, useCompanion } from './queries';
import { useCompanionStyles } from './useCompanionStyles';

/** Modal grid of the captured Pokémon: one tap makes it the companion. */
export function CompanionPicker({ onClose }: { onClose: () => void }) {
  const styles = useCompanionStyles();
  const { skin } = useSkin();
  const view = useCompanion();
  const choose = useChooseCompanion();
  // Who is away on a mission can't be chosen until it is back and opened.
  const away = awayIds(useMissions().data ?? []);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  const pick = (pokemonId: number | null) => {
    choose.mutate(pokemonId);
    onClose();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.picker}
      aria-labelledby={titleId}
      onClose={onClose}
      // A tap on the backdrop (the dialog element itself, outside its content) closes it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.pickerBody}>
        <h2 id={titleId} className={styles.pickerTitle}>
          <Icon name="companion" size={32} />
          Escolha seu companheiro
        </h2>
        <p className={styles.pickerText}>
          Cada dia em que você revela o Pokémon do dia no prazo, o companheiro ganha +1 dia de
          convivência. Trocar não apaga os dias de ninguém.
        </p>
        <ul className={styles.pickerGrid}>
          {view?.captured.map((c) => {
            const current = c.pokemonId === view.entry?.pokemonId;
            const isAway = away.has(c.pokemonId);
            return (
              <li key={c.pokemonId}>
                <button
                  type="button"
                  className={styles.pickerItem}
                  aria-pressed={current}
                  disabled={isAway}
                  onClick={() => pick(c.pokemonId)}
                >
                  <PokemonThumb id={c.pokemonId} size={skin === 'pixel' ? 56 : 60} />
                  <span className={styles.pickerName}>{speciesName(c.pokemonId)}</span>
                  <span className={styles.pickerDays}>
                    {isAway ? 'Em missão' : bondDaysLabel(c.bondDays ?? 0)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className={styles.pickerActions}>
          {view?.entry && (
            <Button variant="ghost" onClick={() => pick(null)}>
              Ficar sem companheiro
            </Button>
          )}
          <Button variant="soft" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </dialog>
  );
}
