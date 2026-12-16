import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { SparkleBurst } from '@/components/ui/SparkleBurst';
import { missionEvent, missionPlace } from '@/domain/missions';
import { speciesName } from '@/domain/speciesIndex';
import { itemSprite, useItemName } from '@/features/companion/items';
import { HabitatScene } from '@/features/habitat/HabitatScene';
import { PokemonThumb } from '@/features/pokemon/PokemonThumb';
import { coinsLabel } from '@/features/shop/coinsLabel';
import { useSkin } from '@/theme/useSkin';
import type { MissionClaim } from './missionService';
import { useMissionStyles } from './useMissionStyles';

/**
 * What a mission brought, told as a short comic: leaving, something that happened at
 * the place, coming back with the coins and the item, and, now and then, a last panel
 * with the new Pokémon that came along. Panels appear one after the other.
 */
export function MissionStory({ claim, onClose }: { claim: MissionClaim; onClose: () => void }) {
  const styles = useMissionStyles();
  const { skin } = useSkin();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const { mission } = claim;
  const reward = mission.reward!;
  const place = missionPlace(mission.place);
  const name = speciesName(mission.pokemonId);
  const itemName = useItemName(reward.item ?? undefined);
  const sprite = reward.item ? itemSprite(reward.item) : null;
  const friend = reward.friend;
  const friendName = friend ? speciesName(friend) : '';
  const thumb = skin === 'pixel' ? 64 : 72;

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  const panels: { key: string; scene: boolean; content: ReactNode; caption: ReactNode }[] = [
    {
      key: 'leave',
      scene: true,
      content: <PokemonThumb id={mission.pokemonId} size={thumb} maxScale={3} />,
      caption: `${name} partiu ${place?.to ?? 'em missão'}.`,
    },
    {
      key: 'event',
      scene: true,
      content: <PokemonThumb id={mission.pokemonId} size={thumb} maxScale={3} />,
      caption: missionEvent(mission, name),
    },
    {
      key: 'back',
      scene: false,
      content: (
        <ul className={styles.loot}>
          <li className={styles.lootItem}>
            <Icon name="coin" size={32} />
            <span>+{coinsLabel(reward.coins)}</span>
          </li>
          {reward.item && (
            <li className={styles.lootItem}>
              {sprite ? (
                <img className={styles.lootSprite} src={sprite} alt="" width={48} height={48} />
              ) : (
                <Icon name="gem" size={32} />
              )}
              <span lang={itemName?.lang}>{itemName?.text ?? reward.item}</span>
            </li>
          )}
        </ul>
      ),
      caption: reward.item
        ? `Na volta, ${name} trouxe moedas e um item. Tudo já está na mochila.`
        : `Na volta, ${name} trouxe moedas. Elas já estão na mochila.`,
    },
  ];
  if (friend) {
    panels.push({
      key: 'friend',
      scene: true,
      content: (
        <span className={styles.duo}>
          <PokemonThumb id={mission.pokemonId} size={thumb} maxScale={3} />
          <PokemonThumb id={friend} size={thumb} maxScale={3} />
          <SparkleBurst pixel={skin === 'pixel'} delay={2600} className={styles.friendBurst} />
        </span>
      ),
      caption: (
        <>
          Fez amizade com{' '}
          <Link to={`/pokemon/${friend}`} className={styles.nameLink} onClick={onClose}>
            {friendName}
          </Link>
          ! {friendName} veio junto e já está capturado.
        </>
      ),
    });
  }

  return (
    <dialog
      ref={dialog}
      className={styles.story}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className={styles.storyBody}>
        <h2 id={titleId} className={styles.storyTitle}>
          <Icon name="flag" size={32} />
          Missão {place?.at ?? ''}
        </h2>
        <ol className={styles.panels}>
          {panels.map((panel, i) => (
            <li
              key={panel.key}
              className={`${styles.panel} ${panel.key === 'friend' ? styles.panelFriend : ''}`}
              style={{ '--i': i } as CSSProperties}
            >
              <div className={panel.scene ? styles.panelScene : styles.panelPlain}>
                {panel.scene && place && <HabitatScene biome={place.id} />}
                <span className={styles.panelContent}>{panel.content}</span>
              </div>
              <p className={styles.caption}>{panel.caption}</p>
            </li>
          ))}
        </ol>
        <p className="visually-hidden" role="status">
          {`${name} trouxe ${coinsLabel(reward.coins)}`}
          {reward.item ? ` e ${itemName?.text ?? 'um item'}` : ''}
          {friend ? `, e ${friendName} veio junto.` : '.'}
        </p>
        <Button ref={closeRef} className={styles.storyClose} onClick={onClose}>
          Guardar
        </Button>
      </div>
    </dialog>
  );
}
