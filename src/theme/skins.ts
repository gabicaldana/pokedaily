import { createContext } from 'react';

/**
 * Visual skins. Both stay available during development so they can be compared:
 *  - `pixel`: pixel-art "handheld" look (default)
 *  - `pastel`: the original soft, rounded look
 */
export const SKINS = ['pixel', 'pastel'] as const;
export type Skin = (typeof SKINS)[number];

export const DEFAULT_SKIN: Skin = 'pixel';
export const SKIN_STORAGE_KEY = 'pokedaily:skin';

const THEME_COLOR: Record<Skin, string> = { pixel: '#f2f0df', pastel: '#f7faf3' };

export function isSkin(value: unknown): value is Skin {
  return typeof value === 'string' && (SKINS as readonly string[]).includes(value);
}

export function readStoredSkin(): Skin {
  try {
    const stored = localStorage.getItem(SKIN_STORAGE_KEY);
    return isSkin(stored) ? stored : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

export function storeSkin(skin: Skin) {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, skin);
  } catch {
    // Private mode / blocked storage: the choice just won't persist.
  }
}

/** Applies the skin to <html data-theme> (which selects the token set) and the browser chrome colour. */
export function applySkin(skin: Skin) {
  document.documentElement.dataset.theme = skin;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[skin]);
}

export interface SkinContextValue {
  skin: Skin;
  setSkin: (skin: Skin) => void;
}

export const SkinContext = createContext<SkinContextValue | null>(null);
