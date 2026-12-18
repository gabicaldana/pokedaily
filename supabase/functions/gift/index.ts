/**
 * Gift codes (Stage 11.7), called by the app from any browser.
 *
 * Anyone: `peek` (what a code gives, without spending it) and `redeem` (spends it, in one
 * database step: see redeem_gift in the migration). The app sends the SHA-256 of its own
 * id, so the same app can redeem again after a crash and gets the same gift.
 *
 * Moderator devices: `enroll` (the 12-letter moderator code makes this device one; it
 * keeps its own random secret, of which only the hash is stored), `check`, `create`,
 * `list`, `cancel` and `leave`. The tables have RLS on and no policies, so only this code
 * (with the secret key) can reach them.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import {
  MAX_BODY_BYTES,
  giftExpiry,
  newGiftCode,
  parseGiftRequest,
  parseGiftReward,
  peekStatus,
  sha256Hex,
  type GiftRow,
} from '../_shared/gift.ts';
import { isAllowedOrigin } from '../_shared/request.ts';

const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<
  string,
  string
>;
const secretKey = secretKeys.default ?? Object.values(secretKeys)[0];
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const LIST_LIMIT = 100;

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

/** A code as the moderator's list reads it. */
interface ListedRow {
  code: string;
  reward: unknown;
  note: string | null;
  created_at: string;
  expires_at: string | null;
  cancelled_at: string | null;
  redeemed_at: string | null;
}

function reply(status: number, body: object, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  });
}

/** True when `id` is an enrolled moderator device and `secret` is its own. */
async function isModerator(id: string, secret: string): Promise<boolean> {
  const { data, error } = await db
    .from('moderators')
    .select('secret_hash')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.secret_hash !== (await sha256Hex(secret))) return false;
  const { error: seenError } = await db
    .from('moderators')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', id);
  if (seenError) throw seenError;
  return true;
}

async function createCode(
  createdBy: string,
  reward: object,
  expiresAt: string | null,
  note: string | null,
): Promise<string> {
  // About a trillion codes: a clash is very unlikely, but try again if it happens.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newGiftCode(crypto.getRandomValues(new Uint8Array(8)));
    const { error } = await db.from('gift_codes').insert({
      code,
      reward,
      note,
      created_by: createdBy,
      expires_at: expiresAt,
    });
    if (!error) return code;
    if (error.code !== '23505') throw error;
  }
  throw new Error('gift: could not find a free code');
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
  const request = parseGiftRequest(body);
  if (!request) return reply(400, { error: 'invalid' }, origin);

  try {
    switch (request.action) {
      case 'peek': {
        const { data: found, error } = await db
          .from('gift_codes')
          .select('reward, expires_at, cancelled_at, redeemed_at, redeemed_by')
          .eq('code', request.code)
          .maybeSingle();
        if (error) throw error;
        const data = found as GiftRow | null;
        const status = peekStatus(data, request.user, new Date());
        const reward = data && (status === 'ok' || status === 'mine') ? data.reward : undefined;
        return reply(
          200,
          { status, ...(reward ? { reward, expiresAt: data!.expires_at } : {}) },
          origin,
        );
      }

      case 'redeem': {
        const { data, error } = await db.rpc('redeem_gift', {
          p_code: request.code,
          p_user: request.user,
        });
        if (error) throw error;
        return reply(200, data as object, origin);
      }

      case 'enroll': {
        const { data, error } = await db
          .from('moderator_code')
          .select('code_hash')
          .eq('id', 1)
          .maybeSingle();
        if (error) throw error;
        if (!data || data.code_hash !== (await sha256Hex(request.code))) {
          return reply(403, { error: 'code' }, origin);
        }
        const { error: upsertError } = await db.from('moderators').upsert({
          id: request.id,
          secret_hash: await sha256Hex(request.secret),
          last_seen_at: new Date().toISOString(),
        });
        if (upsertError) throw upsertError;
        return reply(200, { ok: true }, origin);
      }

      default:
        break;
    }

    // Everything below is for moderator devices only.
    if (!(await isModerator(request.id, request.secret))) {
      return reply(403, { error: 'moderator' }, origin);
    }

    switch (request.action) {
      case 'check':
        return reply(200, { ok: true }, origin);

      case 'leave': {
        const { error } = await db.from('moderators').delete().eq('id', request.id);
        if (error) throw error;
        return reply(200, { ok: true }, origin);
      }

      case 'create': {
        const expiresAt = giftExpiry(request.days, new Date());
        const code = await createCode(request.id, request.reward, expiresAt, request.note);
        return reply(200, { code, expiresAt }, origin);
      }

      case 'list': {
        const { data, error } = await db
          .from('gift_codes')
          .select('code, reward, note, created_at, expires_at, cancelled_at, redeemed_at')
          .order('created_at', { ascending: false })
          .limit(LIST_LIMIT);
        if (error) throw error;
        const codes = ((data ?? []) as ListedRow[]).flatMap((row) => {
          const reward = parseGiftReward(row.reward);
          return reward
            ? [
                {
                  code: row.code,
                  reward,
                  note: row.note,
                  createdAt: row.created_at,
                  expiresAt: row.expires_at,
                  cancelledAt: row.cancelled_at,
                  redeemedAt: row.redeemed_at,
                },
              ]
            : [];
        });
        return reply(200, { codes }, origin);
      }

      case 'cancel': {
        const { data, error } = await db
          .from('gift_codes')
          .update({ cancelled_at: new Date().toISOString() })
          .eq('code', request.code)
          .is('redeemed_at', null)
          .is('cancelled_at', null)
          .select('code');
        if (error) throw error;
        return reply(200, { cancelled: (data ?? []).length > 0 }, origin);
      }
    }
  } catch (error) {
    console.error('gift:', error);
    return reply(500, { error: 'server' }, origin);
  }
});
