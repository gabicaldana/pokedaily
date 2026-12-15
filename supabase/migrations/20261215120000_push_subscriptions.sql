-- PokéDaily, Stage 10.2: one row per device that turned the daily notices on.
--
-- Only the Edge Functions reach this table, with the secret key (service_role, the only
-- role granted access below). RLS is on with no policies, and anon/authenticated lose
-- every privilege, so the publishable key in the app can't read or change anything here,
-- even through the REST API.

create table public.push_subscriptions (
  -- Made by the device (crypto.randomUUID) and kept in its IndexedDB.
  id uuid primary key,
  -- SHA-256 (hex) of the device's random secret; the secret itself is never stored.
  secret_hash text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  -- Push service address and the keys that encrypt each message (Web Push).
  endpoint text not null unique check (length(endpoint) <= 1024),
  p256dh text not null check (length(p256dh) <= 100),
  auth text not null check (length(auth) <= 30),
  -- IANA time zone of the device: notices go out at its local midnight and 8h.
  time_zone text not null check (length(time_zone) between 1 and 64),
  notify_midnight boolean not null default true,
  notify_morning boolean not null default true,
  -- Local day of the device's latest reveal: no notice once today is revealed.
  last_revealed date,
  -- Local day each notice last went out, so it goes at most once a day.
  last_midnight_sent date,
  last_morning_sent date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.push_subscriptions is
  'PokéDaily daily notices: one row per device. Reached only by the push and send-due Edge Functions.';

alter table public.push_subscriptions enable row level security;

revoke all on table public.push_subscriptions from anon, authenticated;

-- New tables get no automatic grants to the API roles: the functions' role needs its own.
grant select, insert, update, delete on table public.push_subscriptions to service_role;
