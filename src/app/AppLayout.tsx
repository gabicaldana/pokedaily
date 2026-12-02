import { Outlet, ScrollRestoration } from 'react-router-dom';
import { BottomNav } from '@/components/ui/BottomNav';
import { PwaNotices } from '@/features/pwa/PwaNotices';
import styles from './AppLayout.module.css';

export function AppLayout() {
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <Outlet />
      </main>
      <PwaNotices />
      <BottomNav />
      <ScrollRestoration />
    </div>
  );
}
