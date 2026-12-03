import { useId } from 'react';
import type { DexFilter, DexProgress, DexSort, DexView } from '@/domain/collection';
import { POKEMON_TYPES, type PokemonType } from '@/domain/models';
import { TYPE_LABELS } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icon';
import { useDexStyles } from './useDexStyles';

const VIEWS: { id: DexView; label: string; count?: keyof DexProgress }[] = [
  { id: 'discovered', label: 'Descobertos', count: 'discovered' },
  { id: 'captured', label: 'Capturados', count: 'captured' },
  { id: 'favorites', label: 'Favoritos', count: 'favorites' },
  { id: 'all', label: 'Todos', count: 'total' },
];

const sortedTypes = [...POKEMON_TYPES].sort((a, b) =>
  TYPE_LABELS[a].localeCompare(TYPE_LABELS[b], 'pt-BR'),
);

interface Props {
  filter: DexFilter;
  progress: DexProgress;
  onChange: (patch: Partial<DexFilter>) => void;
}

export function DexControls({ filter, progress, onChange }: Props) {
  const styles = useDexStyles();
  const ids = { search: useId(), type: useId(), sort: useId() };

  return (
    <div className={styles.controls}>
      <div className={styles.searchField}>
        <label htmlFor={ids.search} className="sr-only">
          Buscar por nome ou número
        </label>
        <Icon name="search" size={32} className={styles.searchIcon} />
        <input
          id={ids.search}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          className={styles.search}
          placeholder="Buscar por nome ou nº"
          value={filter.query}
          onChange={(e) => onChange({ query: e.target.value })}
        />
      </div>

      <div className={styles.views} role="tablist" aria-label="Mostrar">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={filter.view === v.id}
            className={styles.view}
            onClick={() => onChange({ view: v.id })}
          >
            {v.label}
            {v.count && <span className={styles.viewCount}>{progress[v.count]}</span>}
          </button>
        ))}
      </div>

      <div className={styles.selects}>
        <div className={styles.selectField}>
          <label htmlFor={ids.type} className={styles.selectLabel}>
            Tipo
          </label>
          <select
            id={ids.type}
            className={styles.select}
            value={filter.type ?? ''}
            onChange={(e) => onChange({ type: (e.target.value || null) as PokemonType | null })}
          >
            <option value="">Todos os tipos</option>
            {sortedTypes.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.selectField}>
          <label htmlFor={ids.sort} className={styles.selectLabel}>
            Ordem
          </label>
          <select
            id={ids.sort}
            className={styles.select}
            value={filter.sort}
            onChange={(e) => onChange({ sort: e.target.value as DexSort })}
          >
            <option value="number">Número</option>
            <option value="recent">Mais recentes</option>
          </select>
        </div>
      </div>
    </div>
  );
}
