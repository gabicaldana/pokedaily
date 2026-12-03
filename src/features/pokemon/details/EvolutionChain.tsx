import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { describeConditions, flattenChain } from '@/domain/evolution';
import { formatDexNumber, formatPokemonName } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { PokemonArtwork } from '../PokemonArtwork';
import { useEvolutionChain, useTerms } from '../queries';
import { useDetailStyles } from './useDetailStyles';

const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

const artFor = (id: number, name: string) => ({
  displayName: formatPokemonName(name),
  spriteUrl: `${SPRITES}/${id}.png`,
  artworkUrl: `${SPRITES}/other/official-artwork/${id}.png`,
  animatedUrl: `${SPRITES}/versions/generation-v/black-white/animated/${id}.gif`,
});

export function EvolutionChain({
  chainId,
  currentId,
}: {
  chainId: number | null;
  currentId: number;
}) {
  const styles = useDetailStyles();
  const chain = useEvolutionChain(chainId);
  const terms = useTerms().data;

  if (chainId == null) return null;

  let body;
  if (chain.isError) {
    body = <p className={styles.lead}>Não foi possível carregar a linha evolutiva agora.</p>;
  } else if (!chain.data || !terms) {
    body = <Skeleton height={140} />;
  } else if (chain.data.children.length === 0) {
    body = <p className={styles.lead}>Este Pokémon não evolui.</p>;
  } else {
    const lookup = {
      item: (n: string) => terms.item(n).text,
      move: (n: string) => terms.move(n).label.text,
    };
    body = (
      <ol className={styles.evoList}>
        {flattenChain(chain.data).map(({ node, depth, parent }) => {
          const current = node.speciesId === currentId;
          const how = describeConditions(node.conditions, lookup);
          return (
            <li
              key={`${parent?.name ?? ''}>${node.name}`}
              className={styles.evoStep}
              style={{ '--depth': depth } as CSSProperties}
            >
              {parent && (
                <span className={styles.evoArrow} aria-hidden="true">
                  <Icon name="arrow-right" size={20} />
                </span>
              )}
              <Link
                to={`/pokemon/${node.speciesId}`}
                className={`${styles.evoCard} ${current ? styles.evoCurrent : ''}`}
                aria-current={current ? 'page' : undefined}
              >
                <span className={styles.evoArt}>
                  <PokemonArtwork pokemon={artFor(node.speciesId, node.name)} decorative animated />
                </span>
                <span className={styles.evoText}>
                  <span className={styles.evoNo}>{formatDexNumber(node.speciesId)}</span>
                  <span className={styles.evoName}>{formatPokemonName(node.name)}</span>
                  {parent && how.length > 0 && (
                    <span className={styles.evoHow}>{how.join(' ou ')}</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <Card>
      <h3 className={styles.heading}>Linha evolutiva</h3>
      {body}
    </Card>
  );
}
