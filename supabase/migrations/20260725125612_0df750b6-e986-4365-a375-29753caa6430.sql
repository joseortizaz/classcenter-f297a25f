
-- 1) Add WITH CHECK to parent UPDATE policies
DROP POLICY IF EXISTS aj_update_parent ON public.absence_justifications;
CREATE POLICY aj_update_parent ON public.absence_justifications
  FOR UPDATE TO authenticated
  USING (parent_id = auth.uid() AND status = 'pending')
  WITH CHECK (
    parent_id = auth.uid()
    AND tenant_id = public.current_user_tenant()
    AND public.is_parent_of(auth.uid(), student_id)
    AND status = 'pending'
  );

DROP POLICY IF EXISTS ar_update_parent ON public.appointment_requests;
CREATE POLICY ar_update_parent ON public.appointment_requests
  FOR UPDATE TO authenticated
  USING (parent_id = auth.uid() AND status IN ('pending','accepted','rescheduled'))
  WITH CHECK (
    parent_id = auth.uid()
    AND tenant_id = public.current_user_tenant()
    AND public.is_parent_of(auth.uid(), student_id)
    AND status IN ('pending','accepted','rescheduled','cancelled')
  );

DROP POLICY IF EXISTS cres_update ON public.consent_responses;
CREATE POLICY cres_update ON public.consent_responses
  FOR UPDATE TO authenticated
  USING (parent_id = auth.uid())
  WITH CHECK (
    parent_id = auth.uid()
    AND tenant_id = public.current_user_tenant()
    AND public.is_parent_of(auth.uid(), student_id)
  );

-- 2) Set search_path on functions that lack it
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public;

-- 3) Revoke EXECUTE from anon/authenticated/PUBLIC on SECURITY DEFINER functions
--    that should only run under service_role (cron/edge functions).
REVOKE ALL ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_queue_dispatch() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_queue_wake() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.next_ncf(uuid, text) FROM PUBLIC, anon, authenticated;
