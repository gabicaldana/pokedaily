-- Stage 11.7: gift codes and moderator devices. Run once in the SQL Editor.
-- Only the gift Edge Function (secret key) reaches these tables: RLS on, no policies.

-- One row per gift code. The moderator creates them in the app; anyone with the code can
-- redeem it once. `redeemed_by` is the SHA-256 of the redeemer's app id, so the same app
-- can ask again (and get the same gift) if it closed halfway.
create table public.gift_codes (
  code text primary key check (code ~ '^PRES-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'),
  reward jsonb not null check (jsonb_typeof(reward) = 'object'),
  note text check (char_length(note) <= 80),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  cancelled_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by text check (redeemed_by ~ '^[0-9a-f]{64}$')
);
create index gift_codes_created_at on public.gift_codes (created_at desc);
alter table public.gift_codes enable row level security;
grant select, insert, update, delete on public.gift_codes to service_role;

-- The moderator code (12 letters): only its SHA-256 is kept, in a single row. Typing it
-- in the app's "Código de presente" field turns that device into a moderator device.
create table public.moderator_code (
  id int primary key default 1 check (id = 1),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.moderator_code enable row level security;
grant select, insert, update, delete on public.moderator_code to service_role;

-- Each moderator device proves itself with its own random secret (only the hash is
-- kept). Deleting a row takes that device's access away; the code keeps working.
create table public.moderators (
  id uuid primary key,
  secret_hash text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.moderators enable row level security;
grant select, insert, update, delete on public.moderators to service_role;

-- Redeems a code in one step: the row is locked, so two apps can't both get it.
-- Returns {"status": "ok", "reward": {...}} or {"status": "used" | "expired" |
-- "cancelled" | "unknown"}.
create function public.redeem_gift(p_code text, p_user text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  r public.gift_codes;
begin
  select * into r from public.gift_codes where code = p_code for update;
  if not found then
    return jsonb_build_object('status', 'unknown');
  end if;
  if r.redeemed_at is not null then
    if r.redeemed_by = p_user then
      return jsonb_build_object('status', 'ok', 'reward', r.reward);
    end if;
    return jsonb_build_object('status', 'used');
  end if;
  if r.cancelled_at is not null then
    return jsonb_build_object('status', 'cancelled');
  end if;
  if r.expires_at is not null and r.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  update public.gift_codes set redeemed_at = now(), redeemed_by = p_user where code = p_code;
  return jsonb_build_object('status', 'ok', 'reward', r.reward);
end;
$$;
revoke execute on function public.redeem_gift(text, text) from public, anon, authenticated;
grant execute on function public.redeem_gift(text, text) to service_role;

-- To create or change the moderator code, run this on its own (not part of the
-- migration). The code appears only in the result; the table keeps its hash.
--
-- with c as (
--   select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + get_byte(b, i) % 24, 1), '') as code
--   from (select extensions.gen_random_bytes(12) as b) r, generate_series(0, 11) as i
-- )
-- insert into public.moderator_code (id, code_hash)
-- select 1, encode(sha256(convert_to(code, 'UTF8')), 'hex') from c
-- on conflict (id) do update set code_hash = excluded.code_hash, created_at = now()
-- returning (select code from c) as codigo_de_moderador;
