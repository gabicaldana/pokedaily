import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HistoryEntry, Mission } from '@/domain/models';
import { createMemoryStorage } from '@/services/storage/memoryStorage';
import type { AppStorage, PushDevice } from '@/services/storage/storage';
import {
  disablePush,
  enablePush,
  lastRevealedDay,
  missionNotices,
  pushAvailability,
  PushPermissionDenied,
  PushServerError,
  randomSecret,
  readPushConfig,
  setNotices,
  syncPush,
  type PushConfig,
  type PushPlatform,
} from './pushService';

// 65 bytes (an uncompressed P-256 point), base64url: the shape of a real VAPID public key.
const VAPID = 'B' + 'A'.repeat(86);
const OTHER_VAPID = 'B' + 'Q'.repeat(86);
const config: PushConfig = {
  url: 'https://example.supabase.co',
  publishableKey: 'sb_publishable_test',
  vapidPublicKey: VAPID,
};

const keyBytes = (key: string) => {
  const b64 = key.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) =>
    c.charCodeAt(0),
  );
};

/** A browser subscription with just what pushService reads. */
function fakeSubscription(endpoint: string, key: string) {
  return {
    endpoint,
    options: { applicationServerKey: keyBytes(key).buffer },
    toJSON: () => ({ endpoint, keys: { p256dh: 'p256dh-key', auth: 'auth-key' } }),
    unsubscribe: vi.fn(async () => true),
  };
}
type FakeSubscription = ReturnType<typeof fakeSubscription>;

interface Fakes {
  platform: PushPlatform;
  calls: { url: string; body: Record<string, unknown> }[];
  subscribe: ReturnType<typeof vi.fn>;
  current: () => FakeSubscription | null;
}

function fakes(
  opts: {
    permission?: NotificationPermission;
    answer?: NotificationPermission;
    existing?: FakeSubscription | null;
    noWorker?: boolean;
    status?: number;
    offline?: boolean;
  } = {},
): Fakes {
  let permission = opts.permission ?? 'default';
  let subscription = opts.existing ?? null;
  const calls: Fakes['calls'] = [];
  const subscribe = vi.fn(async (o: PushSubscriptionOptionsInit) => {
    const key = new Uint8Array(o.applicationServerKey as ArrayBuffer);
    expect(o.userVisibleOnly).toBe(true);
    subscription = fakeSubscription(
      'https://fcm.googleapis.com/fcm/send/new',
      btoa(String.fromCharCode(...key)),
    );
    return subscription;
  });
  const registration = {
    pushManager: {
      getSubscription: async () => subscription,
      subscribe,
    },
  } as unknown as ServiceWorkerRegistration;
  const platform: PushPlatform = {
    permission: () => permission,
    requestPermission: async () => (permission = opts.answer ?? 'granted'),
    registration: async () => (opts.noWorker ? undefined : registration),
    timeZone: () => 'America/Sao_Paulo',
    fetch: vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (opts.offline) throw new TypeError('Failed to fetch');
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return new Response('{}', { status: opts.status ?? 200 });
    }) as typeof fetch,
  };
  return { platform, calls, subscribe, current: () => subscription };
}

const device: PushDevice = {
  id: '3f2b8c1e-9a4d-4e6f-8b21-5c7d9e0a1b2c',
  secret: 's'.repeat(43),
  notifyMidnight: true,
  notifyMorning: false,
};

const seen = (dateKey: string, revealed: boolean): HistoryEntry => ({
  dateKey,
  pokemonId: 25,
  revealedAt: revealed ? `${dateKey}T12:00:00.000Z` : null,
  late: false,
});

async function storageWith(push: PushDevice | null = null): Promise<AppStorage> {
  const storage = createMemoryStorage();
  await storage.savePushDevice(push);
  return storage;
}

describe('readPushConfig', () => {
  it('needs all three public values', () => {
    const env = {
      VITE_SUPABASE_URL: config.url,
      VITE_SUPABASE_PUBLISHABLE_KEY: config.publishableKey,
      VITE_VAPID_PUBLIC_KEY: VAPID,
    } as ImportMetaEnv;
    expect(readPushConfig(env)).toEqual(config);
    expect(readPushConfig({ ...env, VITE_VAPID_PUBLIC_KEY: '' })).toBeNull();
    expect(readPushConfig({ ...env, VITE_SUPABASE_URL: undefined })).toBeNull();
  });
});

describe('enablePush', () => {
  it('asks, subscribes, saves the device and tells the server', async () => {
    const storage = createMemoryStorage();
    await storage.saveHistoryEntry(seen('2026-12-14', true));
    await storage.saveHistoryEntry(seen('2026-12-15', false));
    const f = fakes();

    await enablePush(storage, config, f.platform);

    expect(f.subscribe).toHaveBeenCalledTimes(1);
    const saved = await storage.getPushDevice();
    expect(saved).toMatchObject({ notifyMidnight: true, notifyMorning: true, notifyMission: true });
    expect(saved!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(saved!.secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(f.calls).toEqual([
      {
        url: 'https://example.supabase.co/functions/v1/push',
        body: {
          action: 'sync',
          id: saved!.id,
          secret: saved!.secret,
          endpoint: 'https://fcm.googleapis.com/fcm/send/new',
          p256dh: 'p256dh-key',
          auth: 'auth-key',
          timeZone: 'America/Sao_Paulo',
          notifyMidnight: true,
          notifyMorning: true,
          notifyMission: true,
          lastRevealed: '2026-12-14',
          missions: [],
        },
      },
    ]);
  });

  it('sends the publishable key, never anything else', async () => {
    const f = fakes();
    await enablePush(await storageWith(), config, f.platform);
    const init = vi.mocked(f.platform.fetch).mock.calls[0]![1]!;
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      apikey: 'sb_publishable_test',
    });
  });

  it('keeps the device it already has', async () => {
    const storage = await storageWith(device);
    const f = fakes();
    await enablePush(storage, config, f.platform);
    expect(await storage.getPushDevice()).toEqual(device);
    expect(f.calls[0]!.body).toMatchObject({ id: device.id, secret: device.secret });
  });

  it('stops at a "no", with nothing saved or sent', async () => {
    const storage = createMemoryStorage();
    const f = fakes({ answer: 'denied' });
    await expect(enablePush(storage, config, f.platform)).rejects.toBeInstanceOf(
      PushPermissionDenied,
    );
    expect(await storage.getPushDevice()).toBeNull();
    expect(f.subscribe).not.toHaveBeenCalled();
    expect(f.calls).toEqual([]);
  });

  it('keeps the device when the server is down, for the next sync', async () => {
    for (const f of [fakes({ status: 500 }), fakes({ offline: true })]) {
      const storage = createMemoryStorage();
      await expect(enablePush(storage, config, f.platform)).rejects.toBeInstanceOf(PushServerError);
      expect(await storage.getPushDevice()).not.toBeNull();
    }
  });

  it('fails clearly while the service worker is not there', async () => {
    const storage = createMemoryStorage();
    const f = fakes({ noWorker: true });
    await expect(enablePush(storage, config, f.platform)).rejects.toThrow(/Tente de novo/);
    expect(await storage.getPushDevice()).toBeNull();
  });

  it('reuses a subscription made with the same key', async () => {
    const existing = fakeSubscription('https://fcm.googleapis.com/fcm/send/old', VAPID);
    const f = fakes({ existing });
    await enablePush(await storageWith(), config, f.platform);
    expect(f.subscribe).not.toHaveBeenCalled();
    expect(existing.unsubscribe).not.toHaveBeenCalled();
    expect(f.calls[0]!.body.endpoint).toBe('https://fcm.googleapis.com/fcm/send/old');
  });

  it('replaces a subscription made with another key', async () => {
    const existing = fakeSubscription('https://fcm.googleapis.com/fcm/send/old', OTHER_VAPID);
    const f = fakes({ existing });
    await enablePush(await storageWith(), config, f.platform);
    expect(existing.unsubscribe).toHaveBeenCalledTimes(1);
    expect(f.subscribe).toHaveBeenCalledTimes(1);
    expect(f.calls[0]!.body.endpoint).toBe('https://fcm.googleapis.com/fcm/send/new');
  });
});

describe('syncPush', () => {
  it('does nothing while notices are off', async () => {
    const f = fakes({ permission: 'granted' });
    expect(await syncPush(createMemoryStorage(), config, f.platform)).toBe(false);
    expect(f.calls).toEqual([]);
  });

  it('sends the current state', async () => {
    const storage = await storageWith(device);
    await storage.saveHistoryEntry(seen('2026-12-15', true));
    const f = fakes({ permission: 'granted' });
    expect(await syncPush(storage, config, f.platform)).toBe(true);
    expect(f.calls[0]!.body).toMatchObject({
      action: 'sync',
      notifyMidnight: true,
      notifyMorning: false,
      // A device from before 0.16.0 gets the mission notices.
      notifyMission: true,
      lastRevealed: '2026-12-15',
      missions: [],
    });
  });

  it('follows the mission switch', async () => {
    const storage = await storageWith(device);
    const f = fakes({ permission: 'granted' });
    await setNotices(storage, config, { notifyMission: false }, f.platform);
    expect(f.calls[0]!.body).toMatchObject({ notifyMidnight: true, notifyMission: false });
  });

  it('waits for the service worker', async () => {
    const f = fakes({ permission: 'granted', noWorker: true });
    expect(await syncPush(await storageWith(device), config, f.platform)).toBe(true);
    expect(f.calls).toEqual([]);
  });

  it('turns the notices off when the browser blocked them meanwhile', async () => {
    const existing = fakeSubscription('https://fcm.googleapis.com/fcm/send/old', VAPID);
    const storage = await storageWith(device);
    const f = fakes({ permission: 'denied', existing });
    expect(await syncPush(storage, config, f.platform)).toBe(false);
    expect(existing.unsubscribe).toHaveBeenCalled();
    expect(await storage.getPushDevice()).toBeNull();
    expect(f.calls.map((c) => c.body)).toEqual([
      { action: 'unsubscribe', id: device.id, secret: device.secret },
    ]);
  });
});

describe('setNotices', () => {
  it('saves the switches and syncs them', async () => {
    const storage = await storageWith(device);
    const f = fakes({ permission: 'granted' });
    await setNotices(storage, config, { notifyMidnight: false, notifyMorning: true }, f.platform);
    expect(await storage.getPushDevice()).toEqual({
      ...device,
      notifyMidnight: false,
      notifyMorning: true,
    });
    expect(f.calls[0]!.body).toMatchObject({ notifyMidnight: false, notifyMorning: true });
  });

  it('ignores a change with notices off', async () => {
    const storage = createMemoryStorage();
    const f = fakes({ permission: 'granted' });
    await setNotices(storage, config, { notifyMidnight: false, notifyMorning: true }, f.platform);
    expect(await storage.getPushDevice()).toBeNull();
    expect(f.calls).toEqual([]);
  });
});

describe('disablePush', () => {
  it('ends the subscription, forgets the device and tells the server', async () => {
    const existing = fakeSubscription('https://fcm.googleapis.com/fcm/send/old', VAPID);
    const storage = await storageWith(device);
    const f = fakes({ permission: 'granted', existing });
    await disablePush(storage, config, f.platform);
    expect(existing.unsubscribe).toHaveBeenCalled();
    expect(await storage.getPushDevice()).toBeNull();
    expect(f.calls.map((c) => c.body)).toEqual([
      { action: 'unsubscribe', id: device.id, secret: device.secret },
    ]);
  });

  it('still ends everything on this device with the server down', async () => {
    const existing = fakeSubscription('https://fcm.googleapis.com/fcm/send/old', VAPID);
    const storage = await storageWith(device);
    const f = fakes({ permission: 'granted', existing, offline: true });
    await expect(disablePush(storage, config, f.platform)).rejects.toBeInstanceOf(PushServerError);
    expect(existing.unsubscribe).toHaveBeenCalled();
    expect(await storage.getPushDevice()).toBeNull();
  });

  it('calls no one when there was nothing to turn off', async () => {
    const f = fakes({ permission: 'granted' });
    await disablePush(createMemoryStorage(), config, f.platform);
    expect(f.calls).toEqual([]);
  });
});

describe('lastRevealedDay', () => {
  it('is the latest revealed day, in any order', () => {
    expect(lastRevealedDay([])).toBeNull();
    expect(lastRevealedDay([seen('2026-12-15', false)])).toBeNull();
    expect(
      lastRevealedDay([
        seen('2026-12-13', true),
        seen('2026-12-15', false),
        seen('2026-12-14', true),
      ]),
    ).toBe('2026-12-14');
  });
});

describe('randomSecret', () => {
  it('is 32 random bytes in base64url', () => {
    const a = randomSecret();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomSecret()).not.toBe(a);
  });
});

describe('pushAvailability', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  });

  const supportPush = (permission: NotificationPermission) => {
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
    vi.stubGlobal('PushManager', class {});
    vi.stubGlobal('Notification', { permission });
  };

  it('says when the browser has no Web Push', () => {
    expect(pushAvailability()).toBe('unsupported');
  });

  it('is ok when supported and not blocked', () => {
    supportPush('default');
    expect(pushAvailability()).toBe('ok');
    supportPush('granted');
    expect(pushAvailability()).toBe('ok');
  });

  it('says when notifications are blocked', () => {
    supportPush('denied');
    expect(pushAvailability()).toBe('denied');
  });

  it('asks iPhone users to install the app first', () => {
    supportPush('default');
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
    );
    expect(pushAvailability()).toBe('ios-install');
  });
});

describe('missionNotices', () => {
  const sent = (over: Partial<Mission> = {}): Mission => ({
    dateKey: '2026-12-18',
    slot: 1,
    place: 'sea',
    pokemonId: 7,
    startedAt: '2026-12-18T12:00:00.000Z',
    endsAt: '2026-12-18T17:00:00.000Z',
    ...over,
  });

  it('tells who comes back from where, for the missions not opened yet', () => {
    const night = sent({ slot: 0, place: 'night', pokemonId: 92, endsAt: '2026-12-19T07:00:00Z' });
    const opened = sent({
      dateKey: '2026-12-17',
      claimedAt: '2026-12-17T18:00:00.000Z',
      reward: { dateKey: '2026-12-17', coins: 1, item: null, friend: null },
    });
    expect(missionNotices([opened, sent(), night])).toEqual([
      {
        at: '2026-12-18T17:00:00.000Z',
        kind: 'day',
        title: 'Squirtle voltou da missão no Mar!',
      },
      {
        at: '2026-12-19T07:00:00.000Z',
        kind: 'night',
        title: 'Gastly voltou do passeio noturno!',
      },
    ]);
  });
});
