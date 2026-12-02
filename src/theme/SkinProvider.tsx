import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SkinContext, applySkin, readStoredSkin, storeSkin, type Skin } from './skins';

export function SkinProvider({ children }: { children: ReactNode }) {
  const [skin, setSkinState] = useState<Skin>(readStoredSkin);

  useEffect(() => applySkin(skin), [skin]);

  const setSkin = useCallback((next: Skin) => {
    setSkinState(next);
    storeSkin(next);
  }, []);

  const value = useMemo(() => ({ skin, setSkin }), [skin, setSkin]);
  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}
