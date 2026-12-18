-- PokéDaily, Stage 11.6: a notice when a mission comes back.
--
-- The app sends, with each sync, the missions still out (at most a day one and a night
-- one): when each is back and the text to show. send-due announces each return once,
-- remembering the latest one sent. Apps before 0.16.0 don't send these fields, so the
-- columns keep their defaults for them.

alter table public.push_subscriptions
  add column notify_mission boolean not null default true,
  add column mission_notices jsonb not null default '[]'::jsonb
    check (jsonb_typeof(mission_notices) = 'array' and jsonb_array_length(mission_notices) <= 2),
  add column mission_sent_until timestamptz;

-- A return is announced within 5 minutes: send-due now runs every 5 minutes (same job
-- name, so this replaces the 15-minute schedule of Stage 10.2).
select cron.schedule(
  'pokedaily-send-due',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://iisroocusqqnqzxepxlm.supabase.co/functions/v1/send-due',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'pokedaily_secret_key'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
