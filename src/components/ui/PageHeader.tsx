import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/Logo';
import pastelStyles from './PageHeader.pastel.module.css';
import pixelStyles from './PageHeader.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

export function PageHeader({
  eyebrow,
  title,
  leading,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  leading?: ReactNode;
}) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <header className={styles.header}>
      <div className={styles.top}>
        {leading}
        <Logo />
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
      </div>
      <h1 className={styles.title}>{title}</h1>
    </header>
  );
}
