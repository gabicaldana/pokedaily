// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  base64UrlDecode,
  base64UrlEncode,
  buildWebPush,
  concat,
  encryptAes128gcm,
  hkdf,
  vapidAuthorization,
  vapidPublicKey,
  type Vapid,
} from './webpush.ts';

const encoder = new TextEncoder();
const label = (text: string) => concat(encoder.encode(text), new Uint8Array([0]));

/** A browser: its key pair and auth secret, as a subscription would carry them. */
async function browser() {
  const keys = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { keys, p256dh: base64UrlEncode(publicRaw), auth: base64UrlEncode(auth), publicRaw };
}

/** What the browser does on arrival (RFC 8291 + RFC 8188), written apart from the sender. */
async function decrypt(body: Uint8Array<ArrayBuffer>, ua: Awaited<ReturnType<typeof browser>>) {
  const salt = body.slice(0, 16);
  const recordSize = new DataView(body.buffer, body.byteOffset).getUint32(16);
  const idLength = body[20]!;
  const asPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);
  const asKey = await crypto.subtle.importKey(
    'raw',
    asPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const secret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, ua.keys.privateKey, 256),
  );
  const ikm = await hkdf(
    base64UrlDecode(ua.auth),
    secret,
    concat(label('WebPush: info'), ua.publicRaw, asPublic),
    32,
  );
  const cek = await hkdf(salt, ikm, label('Content-Encoding: aes128gcm'), 16);
  const nonce = await hkdf(salt, ikm, label('Content-Encoding: nonce'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const record = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ciphertext),
  );
  return { recordSize, idLength, delimiter: record.at(-1), text: record.slice(0, -1) };
}

async function vapidKeys(): Promise<{ vapid: Vapid; publicKey: CryptoKey }> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const privateJWK = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    vapid: { privateJWK, subject: 'https://github.com/gabicaldana/pokedaily' },
    publicKey: pair.publicKey,
  };
}

describe('encryptAes128gcm', () => {
  it('makes a single last record the browser can open', async () => {
    const ua = await browser();
    const text = JSON.stringify({ title: 'PokéDaily', body: 'Squirtle voltou da missão no Mar!' });
    const body = await encryptAes128gcm(encoder.encode(text), ua);
    const opened = await decrypt(body, ua);
    expect(opened.recordSize).toBe(4096);
    expect(opened.idLength).toBe(65);
    expect(opened.delimiter).toBe(2);
    expect(new TextDecoder().decode(opened.text)).toBe(text);
  });

  it('is different every time (new salt and keys)', async () => {
    const ua = await browser();
    const a = await encryptAes128gcm(encoder.encode('oi'), ua);
    const b = await encryptAes128gcm(encoder.encode('oi'), ua);
    expect(base64UrlEncode(a)).not.toBe(base64UrlEncode(b));
  });

  it('refuses broken browser keys', async () => {
    const ua = await browser();
    await expect(
      encryptAes128gcm(encoder.encode('oi'), { ...ua, auth: base64UrlEncode(new Uint8Array(8)) }),
    ).rejects.toThrow('auth');
    await expect(
      encryptAes128gcm(encoder.encode('oi'), {
        ...ua,
        p256dh: base64UrlEncode(new Uint8Array(65)),
      }),
    ).rejects.toThrow('p256dh');
  });
});

describe('vapidAuthorization', () => {
  it('signs a short-lived ES256 token for the push service origin', async () => {
    const { vapid, publicKey } = await vapidKeys();
    const now = new Date('2026-12-18T03:00:00Z');
    const header = await vapidAuthorization(
      'https://web.push.apple.com/QGuQyavXutnMHT/abc',
      vapid,
      now,
    );
    const match = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header);
    expect(match).not.toBeNull();
    const [, head, claims, signature, k] = match!;
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(head!)))).toEqual({
      typ: 'JWT',
      alg: 'ES256',
    });
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(claims!)))).toEqual({
      aud: 'https://web.push.apple.com',
      exp: now.getTime() / 1000 + 3600,
      sub: 'https://github.com/gabicaldana/pokedaily',
    });
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      base64UrlDecode(signature!),
      encoder.encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', publicKey));
    expect(k).toBe(base64UrlEncode(raw));
    expect(vapidPublicKey(vapid.privateJWK)).toBe(k);
  });

  it('refuses a key that is not P-256', async () => {
    const { vapid } = await vapidKeys();
    await expect(
      vapidAuthorization('https://fcm.googleapis.com/x', { ...vapid, privateJWK: { kty: 'RSA' } }),
    ).rejects.toThrow('VAPID');
  });
});

describe('buildWebPush', () => {
  it('sends aes128gcm with TTL, urgency and topic', async () => {
    const ua = await browser();
    const { vapid } = await vapidKeys();
    const payload = {
      title: 'PokéDaily',
      body: 'Um Pokémon novo está esperando por você.',
      tag: 'daily',
    };
    const request = await buildWebPush(
      { endpoint: 'https://web.push.apple.com/abc', p256dh: ua.p256dh, auth: ua.auth },
      payload,
      { ttl: 21600, urgency: 'normal', topic: 'daily' },
      vapid,
    );
    expect(request.endpoint).toBe('https://web.push.apple.com/abc');
    expect(request.headers).toMatchObject({
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '21600',
      Urgency: 'normal',
      Topic: 'daily',
    });
    expect(request.headers.Authorization).toMatch(/^vapid t=/);
    const opened = await decrypt(request.body, ua);
    expect(JSON.parse(new TextDecoder().decode(opened.text))).toEqual(payload);
  });
});
