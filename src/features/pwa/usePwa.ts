import { useEffect, useState, useSyncExternalStore } from 'react';
import { getInstallState, subscribeInstall, type InstallState } from './installPrompt';

/** Current install possibility (re-renders when the browser offers/finishes install). */
export function useInstallState(): InstallState {
  const kind = useSyncExternalStore(subscribeInstall, () => getInstallState().kind);
  return { kind } as InstallState;
}

/** Whether the device currently has a network connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
