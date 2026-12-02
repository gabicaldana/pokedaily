import { Outlet, ScrollRestoration } from 'react-router-dom';
import { BottomNav } from '@/components/ui/BottomNav';
import styles from './AppLayout.module.css';

export function AppLayout() {
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <Outlet />
      </main>
      <BottomNav />
      <ScrollRestoration />
    </div>
  );
}
