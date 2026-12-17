import { describe, expect, it } from 'vitest';
import { isDateKey } from '@/lib/date';
import { RELEASES, type Release } from './changelog';
import { announced, compareVersions, unseenReleases } from './newsSeen';

const release = (version: string): Release => ({ version, date: '2026-12-14', items: ['x'] });
const list = [release('0.11.0'), release('0.10.2'), release('0.10.0'), release('0.9.0')];
const versions = (r: Release[]) => r.map((x) => x.version);

describe('unseenReleases', () => {
  it('shows nothing to a new install', () => {
    expect(unseenReleases(list, null, false)).toEqual([]);
  });

  it('shows every release to someone who used the app before news existed', () => {
    expect(versions(unseenReleases(list, null, true))).toEqual([
      '0.11.0',
      '0.10.2',
      '0.10.0',
      '0.9.0',
    ]);
  });

  it('shows every release newer than the one seen, newest first', () => {
    expect(versions(unseenReleases(list, '0.10.0', true))).toEqual(['0.11.0', '0.10.2']);
    expect(versions(unseenReleases(list, '0.9.0', false))).toEqual(['0.11.0', '0.10.2', '0.10.0']);
  });

  it('shows nothing once the latest was seen', () => {
    expect(unseenReleases(list, '0.11.0', true)).toEqual([]);
  });

  it('leaves out silent releases (no news)', () => {
    const silent: Release = { version: '0.11.1', date: '2026-12-15', items: [] };
    const withSilent = [silent, ...list];
    expect(unseenReleases(withSilent, '0.11.0', true)).toEqual([]);
    expect(versions(unseenReleases(withSilent, '0.10.2', true))).toEqual(['0.11.0']);
    expect(versions(unseenReleases(withSilent, null, true))).not.toContain('0.11.1');
    expect(versions(announced(withSilent))).toEqual(versions(list));
  });
});

describe('compareVersions', () => {
  it('compares numbers, not text', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0')).toBe(0);
    expect(compareVersions('0.9.1', '0.9.10')).toBeLessThan(0);
  });
});

describe('RELEASES', () => {
  it('starts with the version of the app', () => {
    expect(RELEASES[0]?.version).toBe(__APP_VERSION__);
  });

  it('is newest first, with valid dates', () => {
    RELEASES.forEach((r, i) => {
      expect(r.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(isDateKey(r.date)).toBe(true);
      const older = RELEASES[i + 1];
      if (older) {
        expect(compareVersions(r.version, older.version)).toBeGreaterThan(0);
        expect(r.date >= older.date).toBe(true);
      }
    });
  });

  it('has news in its oldest release, so Ajustes > Sobre always has something to show', () => {
    expect(RELEASES.at(-1)?.items.length).toBeGreaterThan(0);
  });

  it('has no emojis', () => {
    for (const r of RELEASES) {
      for (const item of r.items) expect(item).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
