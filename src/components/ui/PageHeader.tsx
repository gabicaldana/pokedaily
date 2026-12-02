import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/Logo';
import styles from './PageHeader.module.css';

export function PageHeader({
  eyebrow,
  title,
  leading,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  leading?: ReactNode;
}) {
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
