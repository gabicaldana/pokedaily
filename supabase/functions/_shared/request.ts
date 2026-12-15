/**
 * Checks what the app sends to the `push` Edge Function. Pure code with no imports, shared
 * by the function (Deno) and the app's tests (Vitest). Anything unexpected is rejected.
 */
import { isValidTimeZone } from './schedule.ts';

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
  if (
    keys !==
    'action,auth,endpoint,id,lastRevealed,notifyMidnight,notifyMorning,p256dh,secret,timeZone'
  ) {
    return null;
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
