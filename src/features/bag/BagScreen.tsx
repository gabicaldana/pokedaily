import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink, Skeleton } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/states';
import type { BagEntry } from '@/domain/bagContents';
import { speciesName } from '@/domain/speciesIndex';
import { useDiscovered } from '@/features/collection/queries';
import { itemSprite, useItemName } from '@/features/companion/items';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { useTerms } from '@/features/pokemon/queries';
import { itemPath } from '@/features/items/itemPath';
import { useSkin, useSkinStyles } from '@/theme/useSkin';
import pastelStyles from './bag.pastel.module.css';
import pixelStyles from './bag.pixel.module.css';
import { useBag } from './useBag';

const useBagStyles = () => useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });

/** Bag screen: every item you hold, how many, and who can evolve with it. */
export function BagScreen() {
  const styles = useBagStyles();
  const { entries, isError } = useBag();
  const discovered = useDiscovered().data;
  const terms = useTerms().data;

  // Items someone can use first, then by the name shown.
  const sorted = useMemo(() => {
    if (!entries) return undefined;
    const name = (item: string) => terms?.item(item).text ?? item;
    return [...entries].sort(
      (a, b) =>
        Number(b.users.length > 0) - Number(a.users.length > 0) ||
        name(a.item).localeCompare(name(b.item), 'pt-BR'),
    );
  }, [entries, terms]);

  if (isError) {
    return (
      <EmptyState icon="cloud" title="Não deu para abrir sua mochila">
        <p>Os dados salvos neste aparelho não puderam ser lidos. Tente recarregar o app.</p>
        <Button variant="soft" className={styles.action} onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </EmptyState>
    );
  }

  if (!sorted || !discovered) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height={120} />
        <Skeleton height={120} />
      </div>
    );
  }

  if (sorted.length === 0) {
    return (
      <EmptyState icon="bag" title="Sua mochila está vazia">
        <p>
          Às vezes, ao capturar o Pokémon do dia, ele traz um item de evolução. Você também pode
          comprar itens na Loja.
        </p>
        <ButtonLink to="/" className={styles.action}>
          Ver o Pokémon de hoje
        </ButtonLink>
      </EmptyState>
    );
  }

  const known = new Set(discovered.map((d) => d.pokemonId));
  const label = (id: number) => (known.has(id) ? speciesName(id) : '???');

  return (
    <ul className={styles.page} aria-label="Itens">
      {sorted.map((entry) => (
        <BagItem key={entry.item} entry={entry} label={label} />
      ))}
    </ul>
  );
}

function BagItem({ entry, label }: { entry: BagEntry; label: (id: number) => string }) {
  const styles = useBagStyles();
  const { skin } = useSkin();
  const name = useItemName(entry.item);
  const sprite = itemSprite(entry.item);
  const titleId = `bag-${entry.item}`;

  return (
    <li className={styles.item} aria-labelledby={titleId}>
      <div className={styles.head}>
        <span className={styles.spriteBox}>
          {sprite && <img className={styles.sprite} src={sprite} alt="" width={48} height={48} />}
        </span>
        <h2 className={styles.name} id={titleId} lang={name?.lang}>
          <Link to={itemPath(entry.item)}>{name?.text}</Link>
        </h2>
        <span className={styles.count} aria-label={`Quantidade: ${entry.count}`}>
          ×{entry.count}
        </span>
      </div>

      {entry.users.length === 0 ? (
        <p className={styles.none}>Nenhum Pokémon capturado usa este item agora.</p>
      ) : (
        <>
          <h3 className={styles.usersTitle}>Quem pode usar</h3>
          <ul className={styles.users}>
            {entry.users.map((user) => (
              <li key={`${user.pokemonId}-${user.to}`}>
                <Link to={`/pokemon/${user.pokemonId}/evoluir`} className={styles.user}>
                  <span className={styles.thumb}>
                    <PokemonThumb id={user.pokemonId} size={skin === 'pixel' ? 40 : 44} />
                  </span>
                  <span className={styles.userText}>
                    <span className={styles.userName}>{speciesName(user.pokemonId)}</span>
                    <span className={styles.userTarget}>Evolui em {label(user.to)}</span>
                  </span>
                  {user.ready && <span className={styles.ready}>Pronto</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </li>
  );
}
