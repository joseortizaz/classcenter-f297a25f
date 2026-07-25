DO $$
DECLARE
  v_jobid bigint;
BEGIN
  SELECT jobid INTO v_jobid FROM cron.job WHERE jobname = 'process-email-queue';
  IF v_jobid IS NOT NULL THEN
    PERFORM cron.unschedule(v_jobid);
  END IF;
END $$;

SELECT cron.schedule(
  'process-email-queue',
  '* * * * *',
  $cron$
  SELECT net.http_post(
    url := 'https://project--04079664-aa9c-4fb2-8dc2-b901de1861c9.lovable.app/api/public/email/process',
    headers := '{"Content-Type":"application/json","apikey":"sb_publishable_FIRzIaH_5o10ekfL2F_coQ_6lI62bzy"}'::jsonb,
    body := '{}'::jsonb
  );
  $cron$
);