/**
 * Called only by pg_cron, every 5 minutes, with the project's secret key in the `apikey`
 * header. Sends each device the daily notice that is due now (see _shared/schedule.ts),
 * recorded so it goes out once per local day, and a notice for each mission that came
 * back (Stage 11.6), recorded so it goes out once. Deletes subscriptions the push service
 * says are gone (404/410).
 *
 * Secrets: VAPID_PRIVATE_JWK (set with `supabase secrets set`); SUPABASE_URL and
 * SUPABASE_SECRET_KEYS come with every Edge Function.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { hashSecret } from '../_shared/request.ts';
import { buildWebPush, type Vapid } from '../_shared/webpush.ts';
import {
  dueMissionNotices,
  dueNotice,
  MISSION_NOTICE_TTL,
  MISSION_BODY,
  type MissionScheduleRow,
  NOTICE_TAG,
  NOTICE_TEXT,
  NOTICE_TTL,
  type ScheduleRow,
} from '../_shared/schedule.ts';

/** Contact for the push services, required by VAPID. The repository, not a person. */
const ADMIN_CONTACT = 'https://github.com/gabicaldana/pokedaily';
const PAGE = 500;
const BATCH = 10;

const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<
  string,
  string
>;
// pg_cron may call with any of the project's secret keys; the database client uses the
// 'default' one, as the push function does.
const secretKeyHashes = await Promise.all(Object.values(secretKeys).map(hashSecret));
const secretKey = secretKeys.default ?? Object.values(secretKeys)[0];
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const privateJWK = Deno.env.get('VAPID_PRIVATE_JWK');
let vapid: Vapid | null = null;
try {
  vapid = privateJWK ? { privateJWK: JSON.parse(privateJWK), subject: ADMIN_CONTACT } : null;
} catch {
  console.error('send-due: VAPID_PRIVATE_JWK is not valid JSON');
}

interface Row extends ScheduleRow, MissionScheduleRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

type Result = 'sent' | 'gone' | 'failed';

interface Payload {
  title: string;
  body: string;
  tag: string;
  /** Screen the notification opens (see src/sw/notifications.ts). */
  path?: string;
}

/** Sends one push; 'gone' deletes the subscription. */
async function push(row: Row, payload: Payload, ttl: number): Promise<Result> {
  const { endpoint, headers, body } = await buildWebPush(
    { endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth },
    payload,
    { ttl, urgency: 'normal', topic: payload.tag },
    vapid!,
  );
  const response = await fetch(endpoint, { method: 'POST', headers, body });
  // The push services say why they refuse (Apple: {"reason": ...}); kept short in the log.
  const answer = response.ok ? '' : (await response.text()).slice(0, 200);
  if (response.ok) await response.body?.cancel();

  if (response.status === 404 || response.status === 410) {
    const { error } = await db.from('push_subscriptions').delete().eq('id', row.id);
    if (error) throw error;
    return 'gone';
  }
  if (!response.ok) {
    // 429 and 5xx: left as is, the next run (5 min) tries again.
    console.warn(`send-due: ${response.status} from ${new URL(endpoint).hostname} ${answer}`);
    return 'failed';
  }
  return 'sent';
}

async function sendDaily(row: Row, now: Date): Promise<Result | null> {
  const due = dueNotice(row, now);
  if (!due) return null;
  const result = await push(
    row,
    { ...NOTICE_TEXT[due.notice], tag: NOTICE_TAG },
    NOTICE_TTL[due.notice],
  );
  if (result !== 'sent') return result;
  const column = due.notice === 'midnight' ? 'last_midnight_sent' : 'last_morning_sent';
  const { error } = await db
    .from('push_subscriptions')
    .update({ [column]: due.dateKey })
    .eq('id', row.id);
  if (error) throw error;
  return 'sent';
}

/** One notice per mission back; the latest one sent is recorded so none goes out twice. */
async function sendMissions(row: Row, now: Date): Promise<Result | null> {
  let sentUntil: string | null = null;
  let result: Result | null = null;
  for (const notice of dueMissionNotices(row, now)) {
    result = await push(
      row,
      { title: notice.title, body: MISSION_BODY, tag: `mission-${notice.kind}`, path: 'missoes' },
      MISSION_NOTICE_TTL,
    );
    if (result !== 'sent') break;
    sentUntil = notice.at;
  }
  if (sentUntil !== null) {
    const { error } = await db
      .from('push_subscriptions')
      .update({ mission_sent_until: sentUntil })
      .eq('id', row.id);
    if (error) throw error;
  }
  return result;
}

async function send(row: Row, now: Date): Promise<Result | null> {
  const daily = await sendDaily(row, now);
  if (daily === 'gone') return daily;
  const missions = await sendMissions(row, now);
  if (missions === 'gone') return missions;
  return daily === 'failed' || missions === 'failed' ? 'failed' : (daily ?? missions);
}

Deno.serve(async (req) => {
  const apikey = req.headers.get('apikey') ?? '';
  if (req.method !== 'POST' || !secretKeyHashes.includes(await hashSecret(apikey))) {
    return new Response('forbidden', { status: 403 });
  }
  if (!vapid) {
    console.error('send-due: VAPID_PRIVATE_JWK is not set');
    return new Response('not configured', { status: 500 });
  }

  const now = new Date();
  const counts: Record<Result, number> = { sent: 0, gone: 0, failed: 0 };
  try {
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from('push_subscriptions')
        .select(
          'id, endpoint, p256dh, auth, time_zone, notify_midnight, notify_morning, last_revealed, last_midnight_sent, last_morning_sent, notify_mission, mission_notices, mission_sent_until',
        )
        .or('notify_midnight.eq.true,notify_morning.eq.true,notify_mission.eq.true')
        .order('id')
        .range(from, from + PAGE - 1);
      if (error) throw error;
      const rows = (data ?? []) as Row[];

      for (let i = 0; i < rows.length; i += BATCH) {
        const results = await Promise.allSettled(
          rows.slice(i, i + BATCH).map((row) => send(row, now)),
        );
        for (const r of results) {
          if (r.status === 'rejected') {
            console.error('send-due:', r.reason);
            counts.failed++;
          } else if (r.value) {
            counts[r.value]++;
          }
        }
      }
      if (rows.length < PAGE) break;
    }
  } catch (error) {
    console.error('send-due:', error);
    return new Response('server error', { status: 500 });
  }
  return new Response(JSON.stringify(counts), {
    headers: { 'Content-Type': 'application/json' },
  });
});
