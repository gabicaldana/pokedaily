import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Gift, GiftReward } from '@/domain/models';
import { speciesName } from '@/domain/speciesIndex';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Button } from '@/components/ui/primitives';
import { formatDateKey, toDateKey } from '@/lib/date';
import { useGifts } from '@/features/collection/queries';
import { GIFT_STATUS_TEXT } from './giftService';
import { giftErrorText, useDescribeReward, useGiftPeek, useRedeemGift } from './queries';
import { useGiftStyles } from './useGiftStyles';

const REWARD_ICON: Record<GiftReward['kind'], IconName> = {
  coins: 'coin',
  item: 'bag',
  pokemon: 'ball',
  extra: 'extra',
};

/** Where to see a gift once it arrived. */
function giftPlace(reward: GiftReward): { to: string; label: string } {
  switch (reward.kind) {
    case 'coins':
      return { to: '/mochila/loja', label: 'Ir para a Loja' };
    case 'item':
      return { to: '/mochila', label: 'Ver na Mochila' };
    case 'pokemon':
      return { to: `/pokemon/${reward.pokemonId}`, label: `Ver ${speciesName(reward.pokemonId)}` };
    case 'extra':
      return { to: '/', label: 'Ir para Hoje' };
  }
}

function receivedText(reward: GiftReward, description: string): string {
  switch (reward.kind) {
    case 'pokemon':
      return `${description} chegou à sua Pokédex, já capturado!`;
    case 'extra':
      return 'Você recebeu 1 revelação extra! Use na tela Hoje, depois de revelar o Pokémon do dia.';
    default:
      return `Você recebeu ${description}!`;
  }
}

interface Props {
  code: string;
  /** Closes the offer (Cancelar, or Fechar after it arrived). */
  onClose?: () => void;
}

/**
 * A gift code looked up on the server: what it gives, and "Resgatar". Nothing is spent
 * until the user confirms; focus lands on "Cancelar" so a stray Enter can't redeem.
 */
export function GiftOffer({ code, onClose }: Props) {
  const styles = useGiftStyles();
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const gifts = useGifts().data;
  const kept: Gift | undefined = gifts?.find((g) => g.code === code);
  const redeem = useRedeemGift();
  const arrived = redeem.data ?? null;
  // Already here (redeemed before on this device): no need to ask the server.
  const peek = useGiftPeek(gifts && !kept && !arrived ? code : null);
  const describe = useDescribeReward();

  const offer = peek.data && (peek.data.status === 'ok' || peek.data.status === 'mine');
  useEffect(() => {
    if (offer) cancelRef.current?.focus();
  }, [offer]);

  let content;
  if (arrived && describe) {
    const place = giftPlace(arrived.reward);
    content = (
      <>
        <p className={styles.reward} role="status">
          <Icon name={REWARD_ICON[arrived.reward.kind]} size={32} />
          {receivedText(arrived.reward, describe(arrived.reward))}
        </p>
        <div className={styles.row}>
          <Link to={place.to}>{place.label}</Link>
          {onClose && (
            <Button variant="soft" onClick={onClose}>
              Fechar
            </Button>
          )}
        </div>
      </>
    );
  } else if (kept) {
    content = (
      <>
        <p>Você já recebeu este presente em {formatDateKey(kept.dateKey)}.</p>
        {onClose && (
          <div className={styles.row}>
            <Button variant="soft" onClick={onClose}>
              Fechar
            </Button>
          </div>
        )}
      </>
    );
  } else if (peek.isError) {
    content = (
      <>
        <p role="alert">{giftErrorText(peek.error)}</p>
        <div className={styles.row}>
          <Button variant="soft" onClick={() => void peek.refetch()}>
            Tentar de novo
          </Button>
          {onClose && (
            <Button variant="soft" onClick={onClose}>
              Fechar
            </Button>
          )}
        </div>
      </>
    );
  } else if (!peek.data || !describe) {
    content = <p role="status">Procurando o presente…</p>;
  } else if (peek.data.status !== 'ok' && peek.data.status !== 'mine') {
    content = (
      <>
        <p role="alert">{GIFT_STATUS_TEXT[peek.data.status]}</p>
        {onClose && (
          <div className={styles.row}>
            <Button variant="soft" onClick={onClose}>
              Fechar
            </Button>
          </div>
        )}
      </>
    );
  } else {
    const { reward, expiresAt } = peek.data;
    content = (
      <>
        <p className={styles.reward}>
          <Icon name={REWARD_ICON[reward.kind]} size={32} />
          {describe(reward)}
        </p>
        {reward.kind === 'pokemon' && (
          <p className={styles.hint}>Ele chega já capturado e sai do sorteio do Pokémon do dia.</p>
        )}
        {reward.kind === 'extra' && (
          <p className={styles.hint}>Fica guardada para usar na tela Hoje, no dia que quiser.</p>
        )}
        {expiresAt && peek.data.status === 'ok' && (
          <p className={styles.hint}>Vale até {formatDateKey(toDateKey(new Date(expiresAt)))}.</p>
        )}
        {redeem.isError && (
          <p className={styles.hint} role="alert">
            {giftErrorText(redeem.error)}
          </p>
        )}
        <div className={styles.choice}>
          {onClose && (
            <Button variant="soft" ref={cancelRef} onClick={onClose} disabled={redeem.isPending}>
              Cancelar
            </Button>
          )}
          <Button onClick={() => redeem.mutate(code)} disabled={redeem.isPending}>
            Resgatar
          </Button>
        </div>
      </>
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className={styles.offer}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && onClose && !redeem.isPending) onClose();
      }}
    >
      <p id={titleId} className={styles.offerTitle}>
        Presente {code}
      </p>
      {content}
    </div>
  );
}
