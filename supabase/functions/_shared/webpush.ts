/**
 * Builds a Web Push request: the message encrypted with "aes128gcm" (RFC 8291 over
 * RFC 8188) and signed for VAPID (RFC 8292). Pure Web Crypto with no imports, shared by
 * the send-due Edge Function (Deno) and the tests (Vitest).
 *
 * Written here because the library used before (@pushforge/builder 2.0.5) only encrypts
 * with the old "aesgcm" draft, which Apple's push service refuses (400), so iPhones never
 * got a notice.
 */

export interface WebPushSubscription {
  endpoint: string;
  /** The browser's public key (65-byte P-256 point), base64url. */
  p256dh: string;
  /** The browser's 16-byte auth secret, base64url. */
  auth: string;
}

export interface WebPushOptions {
  /** Seconds the push service keeps the message while the device is offline. */
  ttl: number;
  urgency?: 'very-low' | 'low' | 'normal' | 'high';
  /** A newer message with the same topic replaces one still waiting at the push service. */
  topic?: string;
}

export interface Vapid {
  /** The server's P-256 private key as a JWK (kty, crv, x, y, d). */
  privateJWK: JsonWebKey;
  /** Contact for the push services: an https: or mailto: URL. */
  subject: string;
}

export interface WebPushRequest {
  endpoint: string;
  headers: Record<string, string>;
  body: Uint8Array<ArrayBuffer>;
}

/** Record size written in the header; the whole message fits in one record. */
const RECORD_SIZE = 4096;
/** The VAPID token is made for each send, so a short life is enough. */
const JWT_SECONDS = 60 * 60;

const encoder = new TextEncoder();

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** HKDF-SHA-256 (RFC 5869), `length` bytes. */
export async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

/** Labels of RFC 8188 / RFC 8291, each followed by a zero byte. */
const label = (text: string) => concat(encoder.encode(text), new Uint8Array([0]));

/**
 * Encrypts `plaintext` for one browser (RFC 8291, aes128gcm). `salt` and `localKeys` are
 * random unless given (tests only).
 */
export async function encryptAes128gcm(
  plaintext: Uint8Array,
  subscription: Pick<WebPushSubscription, 'p256dh' | 'auth'>,
  salt: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(16)),
  localKeys?: CryptoKeyPair,
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = base64UrlDecode(subscription.p256dh);
  const authSecret = base64UrlDecode(subscription.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error('Invalid p256dh key');
  if (authSecret.length !== 16) throw new Error('Invalid auth secret');

  const keys =
    localKeys ??
    ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));
  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, keys.privateKey, 256),
  );

  // RFC 8291 section 3.4: the input key mixes the shared secret with the auth secret.
  const keyInfo = concat(label('WebPush: info'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  // RFC 8188 section 2.2: content key and nonce from the salt.
  const cek = await hkdf(salt, ikm, label('Content-Encoding: aes128gcm'), 16);
  const nonce = await hkdf(salt, ikm, label('Content-Encoding: nonce'), 12);

  // A single record, so it is the last one: delimiter 0x02, no padding.
  const record = concat(plaintext, new Uint8Array([2]));
  if (record.length + 16 > RECORD_SIZE) throw new Error('Push message too long');
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, record),
  );

  // Header: salt (16) | record size (4, big-endian) | key id length (1) | key id.
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ciphertext);
}

/** The server's public key (uncompressed point) from its private JWK, base64url. */
export function vapidPublicKey(jwk: JsonWebKey): string {
  if (!jwk.x || !jwk.y) throw new Error('Invalid VAPID key');
  return base64UrlEncode(
    concat(new Uint8Array([4]), base64UrlDecode(jwk.x), base64UrlDecode(jwk.y)),
  );
}

/** "vapid t=<ES256 JWT>, k=<public key>" for the push service of `endpoint` (RFC 8292). */
export async function vapidAuthorization(
  endpoint: string,
  vapid: Vapid,
  now: Date = new Date(),
): Promise<string> {
  const { kty, crv, x, y, d } = vapid.privateJWK;
  if (kty !== 'EC' || crv !== 'P-256' || !x || !y || !d) throw new Error('Invalid VAPID key');
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty, crv, x, y, d },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64UrlEncode(
    encoder.encode(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(now.getTime() / 1000) + JWT_SECONDS,
        sub: vapid.subject,
      }),
    ),
  );
  const unsigned = `${header}.${claims}`;
  // Web Crypto gives the raw r|s signature (64 bytes), which is what a JWT needs.
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(unsigned)),
  );
  return `vapid t=${unsigned}.${base64UrlEncode(signature)}, k=${vapidPublicKey(vapid.privateJWK)}`;
}

/** The request that delivers `payload` (JSON) to one browser. */
export async function buildWebPush(
  subscription: WebPushSubscription,
  payload: unknown,
  options: WebPushOptions,
  vapid: Vapid,
  now: Date = new Date(),
): Promise<WebPushRequest> {
  const body = await encryptAes128gcm(encoder.encode(JSON.stringify(payload)), subscription);
  const headers: Record<string, string> = {
    Authorization: await vapidAuthorization(subscription.endpoint, vapid, now),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(Math.max(0, Math.floor(options.ttl))),
  };
  if (options.urgency) headers.Urgency = options.urgency;
  if (options.topic) headers.Topic = options.topic;
  return { endpoint: subscription.endpoint, headers, body };
}
