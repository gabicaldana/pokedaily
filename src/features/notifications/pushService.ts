import { isNightMission, missionPlace } from '@/domain/missions';
import type { HistoryEntry, Mission } from '@/domain/models';
import { speciesName } from '@/domain/speciesIndex';
import { isIos, isStandalone } from '@/features/pwa/installPrompt';
import type { AppStorage, PushDevice } from '@/services/storage/storage';

/** Public values from .env: where the server is and the key subscriptions are made with. */
export interface PushConfig {
  url: string;
  publishableKey: string;
  vapidPublicKey: string;
}

export function readPushConfig(env: ImportMetaEnv = import.meta.env): PushConfig | null {
  const url = env.VITE_SUPABASE_URL;
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const vapidPublicKey = env.VITE_VAPID_PUBLIC_KEY;
  return url && publishableKey && vapidPublicKey ? { url, publishableKey, vapidPublicKey } : null;
}

/** The browser APIs used here, so the logic can be tested with fakes. */
export interface PushPlatform {
  permission(): NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  /** The app's service worker; undefined in development (no worker) or before it registers. */
  registration(): Promise<ServiceWorkerRegistration | undefined>;
  timeZone(): string;
  fetch: typeof fetch;
}

export const browserPlatform: PushPlatform = {
  permission: () => Notification.permission,
  requestPermission: () => Notification.requestPermission(),
  registration: () => navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL),
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  fetch: (...args) => fetch(...args),
};

export type PushAvailability = 'ok' | 'unsupported' | 'ios-install' | 'denied';

/** Whether this browser can get the notices now, and if not, why. */
export function pushAvailability(): PushAvailability {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  // On iPhone and iPad, Web Push only exists in the app added to the Home Screen.
  if (isIos() && !isStandalone()) return 'ios-install';
  if (!supported) return 'unsupported';
  return Notification.permission === 'denied' ? 'denied' : 'ok';
}

/** The server couldn't be reached or refused the request. */
export class PushServerError extends Error {
  override name = 'PushServerError';
}

/** The user said no (or had already blocked notifications for the site). */
export class PushPermissionDenied extends Error {
  override name = 'PushPermissionDenied';
}

async function callServer(
  config: PushConfig,
  platform: PushPlatform,
  body: Record<string, unknown>,
): Promise<void> {
  let response: Response;
  try {
    response = await platform.fetch(`${config.url}/functions/v1/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: config.publishableKey },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new PushServerError('Sem conexão com o servidor de notificações.', { cause: error });
  }
  if (!response.ok) {
    throw new PushServerError(`O servidor de notificações respondeu ${response.status}.`);
  }
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** 32 random bytes as base64url (43 characters). */
export function randomSecret(): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.length) return false;
  const view = new Uint8Array(a);
  return view.every((byte, i) => byte === b[i]);
}

/** The latest day whose Pokémon was revealed (the server skips the 8h notice then). */
export function lastRevealedDay(history: readonly HistoryEntry[]): string | null {
  let last: string | null = null;
  for (const e of history) {
    if (e.revealedAt !== null && (last === null || e.dateKey > last)) last = e.dateKey;
  }
  return last;
}

/** The notices this device wants (the mission one is on unless turned off). */
export type NoticeChoice = Pick<PushDevice, 'notifyMidnight' | 'notifyMorning'> & {
  notifyMission: boolean;
};

export const noticeChoice = (device: PushDevice): NoticeChoice => ({
  notifyMidnight: device.notifyMidnight,
  notifyMorning: device.notifyMorning,
  notifyMission: device.notifyMission !== false,
});

/** What the server announces when each mission still out comes back. */
export interface MissionNotice {
  at: string;
  kind: 'day' | 'night';
  title: string;
}

/** "Squirtle voltou da missão no Mar!" or "Gastly voltou do passeio noturno!": the title. */
export function missionBackText(mission: Mission, name: string): string {
  const back = isNightMission(mission)
    ? 'do passeio noturno'
    : `da missão ${missionPlace(mission.place)?.at ?? ''}`.trim();
  return `${name} voltou ${back}!`;
}

/** The missions not opened yet, as notices for the server (at most a day and a night one). */
export function missionNotices(
  missions: readonly Mission[],
  nameOf: (pokemonId: number) => string = speciesName,
): MissionNotice[] {
  return missions
    .filter((m) => m.claimedAt === undefined)
    .map((m) => ({
      at: new Date(m.endsAt).toISOString(),
      kind: isNightMission(m) ? ('night' as const) : ('day' as const),
      title: missionBackText(m, nameOf(m.pokemonId)),
    }))
    .slice(0, 2);
}

/** The browser's subscription, made again if it is gone or uses an old server key. */
async function currentSubscription(
  registration: ServiceWorkerRegistration,
  config: PushConfig,
): Promise<PushSubscription> {
  const key = base64UrlToBytes(config.vapidPublicKey);
  const existing = await registration.pushManager.getSubscription();
  if (existing && sameKey(existing.options.applicationServerKey, key)) return existing;
  if (existing) await existing.unsubscribe();
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function sendSync(
  storage: AppStorage,
  config: PushConfig,
  platform: PushPlatform,
  device: PushDevice,
  subscription: PushSubscription,
): Promise<void> {
  const json = subscription.toJSON();
  const [history, missions] = await Promise.all([storage.getHistory(), storage.getMissions()]);
  await callServer(config, platform, {
    action: 'sync',
    id: device.id,
    secret: device.secret,
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
    timeZone: platform.timeZone(),
    ...noticeChoice(device),
    lastRevealed: lastRevealedDay(history),
    missions: missionNotices(missions),
  });
}

/**
 * Turns the notices on: asks for permission (call it from a tap), subscribes and tells
 * the server. The device is saved before the server call, so if the server is down the
 * next sync (when the app opens) finishes the job.
 */
export async function enablePush(
  storage: AppStorage,
  config: PushConfig,
  platform: PushPlatform = browserPlatform,
): Promise<void> {
  const permission = await platform.requestPermission();
  if (permission !== 'granted') throw new PushPermissionDenied('Notificações não permitidas.');
  const registration = await platform.registration();
  if (!registration) throw new Error('O app ainda não terminou de instalar. Tente de novo.');
  const subscription = await currentSubscription(registration, config);
  const device = (await storage.getPushDevice()) ?? {
    id: crypto.randomUUID(),
    secret: randomSecret(),
    notifyMidnight: true,
    notifyMorning: true,
    notifyMission: true,
  };
  await storage.savePushDevice(device);
  await sendSync(storage, config, platform, device, subscription);
}

/**
 * Brings the server up to date (when the app opens, after a reveal, after sending or
 * opening a mission, after a change of notices): subscription, time zone, last reveal and
 * the missions still out. Returns false when notices are off.
 * If the user blocked notifications in the browser meanwhile, the notices are turned off.
 */
export async function syncPush(
  storage: AppStorage,
  config: PushConfig,
  platform: PushPlatform = browserPlatform,
): Promise<boolean> {
  const device = await storage.getPushDevice();
  if (!device) return false;
  if (platform.permission() !== 'granted') {
    await disablePush(storage, config, platform);
    return false;
  }
  const registration = await platform.registration();
  if (!registration) return true; // the worker isn't there yet: next time
  const subscription = await currentSubscription(registration, config);
  await sendSync(storage, config, platform, device, subscription);
  return true;
}

/** Changes which notices this device gets. */
export async function setNotices(
  storage: AppStorage,
  config: PushConfig,
  notices: Partial<NoticeChoice>,
  platform: PushPlatform = browserPlatform,
): Promise<void> {
  const device = await storage.getPushDevice();
  if (!device) return;
  await storage.savePushDevice({ ...device, ...notices });
  await syncPush(storage, config, platform);
}

/**
 * Turns the notices off on this device. Local first: even with the server down, the
 * browser subscription ends, so the server's next send gets "gone" and drops the row.
 * Throws PushServerError after that if the server couldn't be told.
 */
export async function disablePush(
  storage: AppStorage,
  config: PushConfig,
  platform: PushPlatform = browserPlatform,
): Promise<void> {
  const device = await storage.getPushDevice();
  const registration = await platform.registration();
  const subscription = await registration?.pushManager.getSubscription();
  await subscription?.unsubscribe();
  await storage.savePushDevice(null);
  if (device) {
    await callServer(config, platform, {
      action: 'unsubscribe',
      id: device.id,
      secret: device.secret,
    });
  }
}
