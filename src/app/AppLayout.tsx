import { Outlet, ScrollRestoration } from 'react-router-dom';
import { BottomNav } from '@/components/ui/BottomNav';
import { NewsGate } from '@/features/news/NewsGate';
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
      <NewsGate />
      <ScrollRestoration />
    </div>
  );
}
