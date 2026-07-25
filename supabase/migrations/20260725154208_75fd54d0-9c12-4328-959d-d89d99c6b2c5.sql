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
  v_text text;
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
      -- Best-effort HTML->text so the native API's required `text` field is populated.
      v_text := regexp_replace(regexp_replace(regexp_replace(r.html,
                  '<style[^<]*</style>', ' ', 'gi'),
                  '<[^>]+>', ' ', 'g'),
                  '\s+', ' ', 'g');
      v_payload := jsonb_build_object(
        'to', r.to_email,
        'from', v_from,
        'sender_domain', 'notify.classcenterdr.com',
        'subject', r.subject,
        'html', r.html,
        'text', trim(v_text),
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

-- Reset the previously-flushed test row so we can retry with the fixed payload.
UPDATE public.email_queue
   SET sent_at = NULL, attempts = 0, error = NULL
 WHERE id = '77669d1a-df12-448e-ba60-225993973505';

SELECT public.flush_email_queue();