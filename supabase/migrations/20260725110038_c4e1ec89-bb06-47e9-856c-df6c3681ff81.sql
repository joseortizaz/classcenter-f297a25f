
-- Enable pg_net + pg_cron (idempotent)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Store cron secret in vault (or use direct GUC — simplest: hardcoded via cron.schedule with settings)
-- We store the URL + secret as pg_settings via ALTER DATABASE is not allowed, so use vault:
DO $$
DECLARE v_secret text;
BEGIN
  -- Unschedule prior job if any
  PERFORM cron.unschedule('process-email-queue') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-email-queue');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Schedule every minute; the URL and header secret are baked in.
-- Uses stable project URL that always serves the latest published deployment.
SELECT cron.schedule(
  'process-email-queue',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://project--04079664-aa9c-4fb2-8dc2-b901de1861c9.lovable.app/api/public/email/process',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_cron_secret' LIMIT 1)
    ),
    body := '{}'::jsonb
  );
  $$
);
