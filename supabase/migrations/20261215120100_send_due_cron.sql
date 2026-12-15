-- PokéDaily, Stage 10.2: every 15 minutes, pg_cron calls the send-due Edge Function,
-- which sends the notices that are due in each device's time zone.
--
-- Before running this, store the project's secret key (sb_secret_...) in the Vault,
-- typed by hand in the SQL editor and never saved in a file:
--
--   select vault.create_secret('<secret key>', 'pokedaily_secret_key');
--
-- The key is read from the Vault at each run, so it never appears in the job's text.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Same name again replaces the job, so this can be run more than once.
select cron.schedule(
  'pokedaily-send-due',
  '*/15 * * * *',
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
