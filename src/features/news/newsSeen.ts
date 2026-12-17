import type { Release } from './changelog';

/** Last version whose news this device has seen (device setting, like the skin). */
export const NEWS_SEEN_KEY = 'pokedaily:news-seen';

/** Compares "MAJOR.MINOR.PATCH" versions numerically: negative, zero or positive. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Releases with news to tell: a silent release (no items, layout fixes only) is left out. */
export function announced(releases: readonly Release[]): Release[] {
  return releases.filter((r) => r.items.length > 0);
}

/**
 * Releases to announce on opening the app, newest first, silent ones left out.
 * - `seen` null and no earlier data: a new install, nothing to announce (the caller marks
 *   the latest version as seen).
 * - `seen` null with earlier data: someone using the app before news existed, who never
 *   saw this window: every release.
 * - Otherwise every release newer than `seen`.
 */
export function unseenReleases(
  releases: readonly Release[],
  seen: string | null,
  usedBefore: boolean,
): Release[] {
  if (seen === null) return usedBefore ? announced(releases) : [];
  return announced(releases).filter((r) => compareVersions(r.version, seen) > 0);
}

export function readNewsSeen(): string | null {
  try {
    return localStorage.getItem(NEWS_SEEN_KEY);
  } catch {
    return null;
  }
}

export function markNewsSeen(version: string): void {
  try {
    localStorage.setItem(NEWS_SEEN_KEY, version);
  } catch {
    // Private mode or storage full: the news shows again next time, which is harmless.
  }
}
