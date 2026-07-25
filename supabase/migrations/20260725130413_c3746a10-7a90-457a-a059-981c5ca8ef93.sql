
DROP POLICY IF EXISTS "Usuarios actualizan su propio perfil" ON public.profiles;
CREATE POLICY "Usuarios actualizan su propio perfil" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND tenant_id IS NOT DISTINCT FROM public.current_user_tenant());

DROP POLICY IF EXISTS "aj_update_parent" ON public.absence_justifications;
CREATE POLICY "aj_update_parent" ON public.absence_justifications
  FOR UPDATE TO authenticated
  USING (parent_id = auth.uid())
  WITH CHECK (parent_id = auth.uid() AND public.is_parent_of(auth.uid(), student_id));

DROP POLICY IF EXISTS "ar_update_parent" ON public.appointment_requests;
CREATE POLICY "ar_update_parent" ON public.appointment_requests
  FOR UPDATE TO authenticated
  USING (parent_id = auth.uid())
  WITH CHECK (parent_id = auth.uid() AND public.is_parent_of(auth.uid(), student_id));

DROP POLICY IF EXISTS "cres_update" ON public.consent_responses;
CREATE POLICY "cres_update" ON public.consent_responses
  FOR UPDATE TO authenticated
  USING (parent_id = auth.uid())
  WITH CHECK (parent_id = auth.uid() AND public.is_parent_of(auth.uid(), student_id));
