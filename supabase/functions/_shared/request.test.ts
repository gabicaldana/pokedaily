// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hashSecret, isAllowedOrigin, isPushEndpoint, parsePushRequest } from './request.ts';

const ID = '3f2b8c1e-9a4d-4e6f-8b21-5c7d9e0a1b2c';
const SECRET = 'a'.repeat(43);

const sync = (patch: Record<string, unknown> = {}) => ({
  action: 'sync',
  id: ID,
  secret: SECRET,
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
  p256dh: 'B' + 'x'.repeat(86), // 65 bytes, base64url without padding
  auth: 'y'.repeat(22), // 16 bytes
  timeZone: 'America/Sao_Paulo',
  notifyMidnight: true,
  notifyMorning: false,
  lastRevealed: '2026-12-15',
  ...patch,
});

describe('parsePushRequest', () => {
  it('accepts a ping with nothing else', () => {
    expect(parsePushRequest({ action: 'ping' })).toEqual({ action: 'ping' });
    expect(parsePushRequest({ action: 'ping', id: ID })).toBeNull();
  });

  it('accepts a well-formed sync', () => {
    expect(parsePushRequest(sync())).toEqual(sync());
    expect(parsePushRequest(sync({ lastRevealed: null }))).toEqual(sync({ lastRevealed: null }));
  });

  it('accepts an unsubscribe', () => {
    const body = { action: 'unsubscribe', id: ID, secret: SECRET };
    expect(parsePushRequest(body)).toEqual(body);
    expect(parsePushRequest({ ...body, endpoint: 'x' })).toBeNull();
  });

  it('refuses missing, extra or malformed fields', () => {
    const { timeZone: _omit, ...missing } = sync();
    void _omit;
    for (const body of [
      null,
      [],
      'sync',
      {},
      { action: 'delete', id: ID, secret: SECRET },
      missing,
      sync({ extra: 1 }),
      sync({ id: ID.toUpperCase() }),
      sync({ id: 'not-a-uuid' }),
      sync({ secret: 'short' }),
      sync({ p256dh: 'x'.repeat(10) }),
      sync({ auth: 'y'.repeat(30) }),
      sync({ timeZone: 'Nowhere/Land' }),
      sync({ notifyMidnight: 'true' }),
      sync({ lastRevealed: '15/12/2026' }),
      sync({ endpoint: 'https://example.com/push' }),
    ]) {
      expect(parsePushRequest(body), JSON.stringify(body)).toBeNull();
    }
  });
});

describe('parsePushRequest with missions (0.16.0)', () => {
  const notice = {
    at: '2026-12-18T20:30:00.000Z',
    kind: 'day',
    title: 'Squirtle voltou da missão no Mar!',
  };
  const withMissions = (missions: unknown[] = [notice], patch: Record<string, unknown> = {}) =>
    sync({ notifyMission: true, missions, ...patch });

  it('accepts the missions still out, or none', () => {
    expect(parsePushRequest(withMissions())).toEqual(withMissions());
    expect(parsePushRequest(withMissions([]))).toEqual(withMissions([]));
    const night = { ...notice, kind: 'night', at: '2026-12-19T06:00:00Z' };
    expect(parsePushRequest(withMissions([notice, night]))).toMatchObject({
      missions: [notice, { ...night, at: '2026-12-19T06:00:00.000Z' }],
    });
  });

  it('still accepts the apps from before, without them', () => {
    expect(parsePushRequest(sync())).not.toHaveProperty('missions');
  });

  it('refuses malformed missions', () => {
    for (const body of [
      sync({ missions: [notice] }),
      sync({ notifyMission: true }),
      withMissions([notice], { notifyMission: 'yes' }),
      withMissions([notice, notice, notice]),
      withMissions([{ ...notice, at: 'amanhã' }]),
      withMissions([{ ...notice, at: '2026-12-18 20:30' }]),
      withMissions([{ ...notice, kind: 'dawn' }]),
      withMissions([{ ...notice, title: '' }]),
      withMissions([{ ...notice, title: 'x'.repeat(81) }]),
      withMissions([{ ...notice, title: '<b>Oi</b>' }]),
      withMissions([{ ...notice, title: 'linha\nnova' }]),
      withMissions([{ ...notice, extra: 1 }]),
      withMissions([{ at: notice.at, kind: 'day', body: notice.title }]),
      withMissions({} as unknown as unknown[]),
    ]) {
      expect(parsePushRequest(body), JSON.stringify(body)).toBeNull();
    }
  });
});

describe('isPushEndpoint', () => {
  it('accepts the browsers’ push services', () => {
    for (const url of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://web.push.apple.com/QWxhZGRpbg',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-by3p.notify.windows.com/w/?token=abc',
    ]) {
      expect(isPushEndpoint(url), url).toBe(true);
    }
  });

  it('refuses any other address', () => {
    for (const url of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/fcm/send/abc',
      'https://user:pass@fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com.evil.example/x',
      'https://evilpush.apple.com.example/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'not a url',
      `https://fcm.googleapis.com/${'a'.repeat(1024)}`,
    ]) {
      expect(isPushEndpoint(url), url).toBe(false);
    }
  });
});

describe('hashSecret', () => {
  it('is the hex SHA-256', async () => {
    expect(await hashSecret('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('isAllowedOrigin', () => {
  it('allows the published site and local development only', () => {
    expect(isAllowedOrigin('https://gabicaldana.github.io')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:4173')).toBe(true);
    expect(isAllowedOrigin(null)).toBe(false);
    expect(isAllowedOrigin('https://gabicaldana.github.io.evil.example')).toBe(false);
    expect(isAllowedOrigin('http://gabicaldana.github.io')).toBe(false);
    expect(isAllowedOrigin('https://localhost:5173')).toBe(false);
  });
});
