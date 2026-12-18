/**
 * Called by the app (any browser): saves, updates or deletes this device's push
 * subscription. Each device proves it owns its row with a random secret it made itself;
 * only the secret's hash is stored. The table has RLS on and no policies, so only this
 * code (with the secret key) can reach it.
 *
 * Actions: `sync` (create or update the row), `unsubscribe` (delete it) and `ping`
 * (the daily GitHub Actions call that keeps the free project from pausing).
 */
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import {
  hashSecret,
  isAllowedOrigin,
  MAX_BODY_BYTES,
  parsePushRequest,
} from '../_shared/request.ts';

const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<
  string,
  string
>;
const secretKey = secretKeys.default ?? Object.values(secretKeys)[0];
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: 'Origin' };
  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'apikey, authorization, content-type, x-client-info';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

function reply(status: number, body: object, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  });
}

/** True when the row doesn't exist yet or belongs to this secret. */
async function owns(id: string, secretHash: string): Promise<'new' | 'mine' | 'other'> {
  const { data, error } = await db
    .from('push_subscriptions')
    .select('secret_hash')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return 'new';
  return data.secret_hash === secretHash ? 'mine' : 'other';
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') return reply(405, { error: 'method' }, origin);

  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return reply(413, { error: 'size' }, origin);
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, { error: 'json' }, origin);
  }
  const request = parsePushRequest(body);
  if (!request) return reply(400, { error: 'invalid' }, origin);

  try {
    if (request.action === 'ping') {
      // A plain read: a HEAD request (count only) hides errors such as a missing table.
      const { error } = await db.from('push_subscriptions').select('id').limit(1);
      if (error) throw error;
      return reply(200, { ok: true }, origin);
    }

    const secretHash = await hashSecret(request.secret);
    const owner = await owns(request.id, secretHash);
    if (owner === 'other') return reply(403, { error: 'secret' }, origin);

    if (request.action === 'unsubscribe') {
      if (owner === 'mine') {
        const { error } = await db.from('push_subscriptions').delete().eq('id', request.id);
        if (error) throw error;
      }
      return reply(200, { ok: true }, origin);
    }

    // A browser keeps one endpoint per site: a row with the same endpoint under another
    // id is this same browser after "Apagar tudo" or a lost IndexedDB, so it goes.
    const { error: dupError } = await db
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', request.endpoint)
      .neq('id', request.id);
    if (dupError) throw dupError;

    const { error } = await db.from('push_subscriptions').upsert({
      id: request.id,
      secret_hash: secretHash,
      endpoint: request.endpoint,
      p256dh: request.p256dh,
      auth: request.auth,
      time_zone: request.timeZone,
      notify_midnight: request.notifyMidnight,
      notify_morning: request.notifyMorning,
      last_revealed: request.lastRevealed,
      // Apps before 0.16.0 don't send these: the row keeps what it had.
      ...(request.missions
        ? { notify_mission: request.notifyMission, mission_notices: request.missions }
        : {}),
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return reply(200, { ok: true }, origin);
  } catch (error) {
    console.error('push:', error);
    return reply(500, { error: 'server' }, origin);
  }
});
