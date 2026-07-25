-- Flush deferred emails from our legacy queue into the native pgmq queue.
CREATE OR REPLACE FUNCTION public.flush_email_queue()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_tenant_name text;
  v_from text;
  v_msg_id uuid;
  v_payload jsonb;
  v_count integer := 0;
BEGIN
  FOR r IN
    SELECT * FROM public.email_queue
     WHERE sent_at IS NULL
       AND attempts < 5
       AND scheduled_for <= now()
     ORDER BY scheduled_for ASC
     LIMIT 100
  LOOP
    BEGIN
      SELECT name INTO v_tenant_name FROM public.tenants WHERE id = r.tenant_id;
      v_from := COALESCE(regexp_replace(v_tenant_name, '[<>"]', '', 'g'), 'Class Center')
                || ' <notify@notify.classcenterdr.com>';
      v_msg_id := gen_random_uuid();
      v_payload := jsonb_build_object(
        'to', r.to_email,
        'from', v_from,
        'sender_domain', 'notify.classcenterdr.com',
        'subject', r.subject,
        'html', r.html,
        'purpose', 'transactional',
        'label', r.kind,
        'idempotency_key', COALESCE(r.idempotency_key, v_msg_id::text),
        'message_id', v_msg_id::text,
        'queued_at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      PERFORM public.enqueue_email('transactional_emails', v_payload);
      UPDATE public.email_queue
         SET sent_at = now(), attempts = attempts + 1, error = NULL
       WHERE id = r.id;
      v_count := v_count + 1;
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.email_queue
         SET attempts = attempts + 1, error = SQLERRM
       WHERE id = r.id;
    END;
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.flush_email_queue() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.flush_email_queue() TO service_role;

-- Schedule flush every 5 minutes (unschedule any prior copy).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'flush-email-queue') THEN
    PERFORM cron.unschedule('flush-email-queue');
  END IF;
  PERFORM cron.schedule('flush-email-queue', '*/5 * * * *', $cron$ SELECT public.flush_email_queue(); $cron$);
END $$;

-- Flush now to pick up the pending test row (and any others).
SELECT public.flush_email_queue();