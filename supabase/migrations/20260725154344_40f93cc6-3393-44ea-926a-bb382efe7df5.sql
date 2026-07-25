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
  v_token text;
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
      v_text := regexp_replace(regexp_replace(regexp_replace(r.html,
                  '<style[^<]*</style>', ' ', 'gi'),
                  '<[^>]+>', ' ', 'g'),
                  '\s+', ' ', 'g');

      -- Get or create the recipient's unsubscribe token.
      SELECT token INTO v_token FROM public.email_unsubscribe_tokens WHERE email = r.to_email;
      IF v_token IS NULL THEN
        v_token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
        INSERT INTO public.email_unsubscribe_tokens (email, token) VALUES (r.to_email, v_token)
          ON CONFLICT DO NOTHING;
        SELECT token INTO v_token FROM public.email_unsubscribe_tokens WHERE email = r.to_email;
      END IF;

      v_payload := jsonb_build_object(
        'to', r.to_email,
        'from', v_from,
        'sender_domain', 'notify.classcenterdr.com',
        'subject', r.subject,
        'html', r.html,
        'text', trim(v_text),
        'purpose', 'transactional',
        'label', r.kind,
        'idempotency_key', v_msg_id::text,
        'unsubscribe_token', v_token,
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

-- Purge poisoned messages queued before the payload fix so the retry loop starts clean.
DELETE FROM pgmq.q_transactional_emails;

-- Reset test row for a fresh retry.
UPDATE public.email_queue
   SET sent_at = NULL, attempts = 0, error = NULL
 WHERE id = '77669d1a-df12-448e-ba60-225993973505';

SELECT public.flush_email_queue();