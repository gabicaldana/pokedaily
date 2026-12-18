/**
 * Checks what the app sends to the `push` Edge Function. Pure code with no imports, shared
 * by the function (Deno) and the app's tests (Vitest). Anything unexpected is rejected.
 */
import { isValidTimeZone } from './schedule.ts';

/** A mission still out (or back and not opened): when it is back and what to say then. */
export interface MissionNotice {
  /** ISO timestamp the mission is back. */
  at: string;
  /** Day and night missions get their own notification (tags mission-day, mission-night). */
  kind: 'day' | 'night';
  /** "Squirtle voltou da missão no Mar!": the notification's title. */
  title: string;
}

export interface SyncRequest {
  action: 'sync';
  id: string;
  secret: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timeZone: string;
  notifyMidnight: boolean;
  notifyMorning: boolean;
  lastRevealed: string | null;
  /**
   * Absent from apps older than 0.16.0, which keep sending the earlier fields only: the
   * row's mission notices are then left as they are.
   */
  notifyMission?: boolean;
  missions?: MissionNotice[];
}

export interface UnsubscribeRequest {
  action: 'unsubscribe';
  id: string;
  secret: string;
}

export interface PingRequest {
  action: 'ping';
}

export type PushRequest = SyncRequest | UnsubscribeRequest | PingRequest;

export const MAX_BODY_BYTES = 4096;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url
const P256DH_RE = /^[A-Za-z0-9_-]{86,88}={0,2}$/; // 65-byte public key
const AUTH_RE = /^[A-Za-z0-9_-]{22}={0,2}$/; // 16-byte secret
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
/** At most a day mission and a night mission are out at once. */
export const MAX_MISSION_NOTICES = 2;
/** The service worker shows titles up to 80 characters. */
export const MAX_NOTICE_TITLE = 80;

/** Plain text for a notification: no control characters, no markup. */
const isNoticeTitle = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.trim().length > 0 &&
  v.length <= MAX_NOTICE_TITLE &&
  // eslint-disable-next-line no-control-regex
  !/[\u0000-\u001f\u007f<>]/.test(v);

function parseMissionNotices(v: unknown): MissionNotice[] | null {
  if (!Array.isArray(v) || v.length > MAX_MISSION_NOTICES) return null;
  const notices: MissionNotice[] = [];
  for (const item of v) {
    if (!isRecord(item) || Object.keys(item).sort().join(',') !== 'at,kind,title') return null;
    const { at, kind, title } = item;
    if (typeof at !== 'string' || !ISO_RE.test(at) || Number.isNaN(Date.parse(at))) return null;
    if (kind !== 'day' && kind !== 'night') return null;
    if (!isNoticeTitle(title)) return null;
    notices.push({ at: new Date(at).toISOString(), kind, title });
  }
  return notices;
}

/** Hosts of the browsers' push services. A subscription anywhere else is refused, so the
 * server never sends requests to an address someone made up. */
const PUSH_HOSTS: readonly RegExp[] = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge on Android, Samsung Internet
  /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, // Safari (iPhone, iPad, Mac)
  /^(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com$/, // Firefox
  /^(?:[a-z0-9-]+\.)*notify\.windows\.com$/, // Edge on Windows
];

export function isPushEndpoint(value: string): boolean {
  if (value.length > 1024) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    url.port === '' &&
    url.username === '' &&
    url.password === '' &&
    PUSH_HOSTS.some((re) => re.test(url.hostname))
  );
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const str = (v: unknown, re: RegExp): v is string => typeof v === 'string' && re.test(v);

/** Returns the request, or null when anything is missing, extra or malformed. */
export function parsePushRequest(body: unknown): PushRequest | null {
  if (!isRecord(body)) return null;
  const keys = Object.keys(body).sort().join(',');

  if (body.action === 'ping') return keys === 'action' ? { action: 'ping' } : null;

  if (!str(body.id, UUID_RE) || !str(body.secret, SECRET_RE)) return null;
  const id = body.id;
  const secret = body.secret;

  if (body.action === 'unsubscribe') {
    return keys === 'action,id,secret' ? { action: 'unsubscribe', id, secret } : null;
  }

  if (body.action !== 'sync') return null;
  const base =
    'action,auth,endpoint,id,lastRevealed,notifyMidnight,notifyMorning,p256dh,secret,timeZone';
  const withMissions =
    'action,auth,endpoint,id,lastRevealed,missions,notifyMidnight,notifyMission,notifyMorning,p256dh,secret,timeZone';
  if (keys !== base && keys !== withMissions) return null;
  let missionFields: Pick<SyncRequest, 'notifyMission' | 'missions'> = {};
  if (keys === withMissions) {
    const missions = parseMissionNotices(body.missions);
    if (typeof body.notifyMission !== 'boolean' || !missions) return null;
    missionFields = { notifyMission: body.notifyMission, missions };
  }
  const { endpoint, p256dh, auth, timeZone, notifyMidnight, notifyMorning, lastRevealed } = body;
  if (typeof endpoint !== 'string' || !isPushEndpoint(endpoint)) return null;
  if (!str(p256dh, P256DH_RE) || !str(auth, AUTH_RE)) return null;
  if (typeof timeZone !== 'string' || !isValidTimeZone(timeZone)) return null;
  if (typeof notifyMidnight !== 'boolean' || typeof notifyMorning !== 'boolean') return null;
  if (lastRevealed !== null && !str(lastRevealed, DATE_RE)) return null;
  return {
    action: 'sync',
    id,
    secret,
    endpoint,
    p256dh,
    auth,
    timeZone,
    notifyMidnight,
    notifyMorning,
    lastRevealed,
    ...missionFields,
  };
}

/** SHA-256 of the device secret, hex. Only the hash is stored. */
export async function hashSecret(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Sites allowed to call the function from a browser. */
export function isAllowedOrigin(origin: string | null): origin is string {
  if (origin === null) return false;
  return (
    origin === 'https://gabicaldana.github.io' ||
    /^http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5}$/.test(origin)
  );
}
