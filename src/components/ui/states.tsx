import type { ReactNode } from 'react';
import { PokeApiError } from '@/services/pokeapi/client';
import { Icon, type IconName } from './Icon';
import { Button } from './primitives';
import pastelStyles from './states.pastel.module.css';
import pixelStyles from './states.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

function describeError(error: unknown): { title: string; message: string } {
  if (error instanceof PokeApiError) {
    switch (error.kind) {
      case 'network':
        return {
          title: 'Sem conexão',
          message: 'Parece que você está offline. Conecte-se e tente de novo!',
        };
      case 'timeout':
        return {
          title: 'Demorou demais…',
          message: 'A PokéAPI está lenta agora. Tente novamente.',
        };
      case 'not-found':
        return { title: 'Não encontrado', message: 'Esse Pokémon fugiu da Pokédex.' };
      default:
        return {
          title: 'Algo deu errado',
          message: 'A PokéAPI respondeu com um erro. Tente de novo.',
        };
    }
  }
  return { title: 'Algo deu errado', message: 'Ocorreu um erro inesperado. Tente novamente.' };
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { title, message } = describeError(error);
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <div className={styles.state} role="alert">
      <span className={styles.icon}>
        <Icon name="cloud" size={48} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.message}>{message}</p>
      {onRetry && (
        <Button variant="soft" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
}) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <div className={styles.state}>
      <span className={styles.icon}>
        <Icon name={icon} size={48} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      {children && <div className={styles.message}>{children}</div>}
    </div>
  );
}
