
-- user_roles: allow admin/secretary to read roles within their tenant
CREATE POLICY "Staff read tenant roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IS NOT NULL
    AND tenant_id = public.current_user_tenant()
    AND (
      public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
      OR public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
    )
  );

-- parent_links: extend read to secretary
DROP POLICY IF EXISTS "read parent links scoped" ON public.parent_links;
CREATE POLICY "read parent links scoped"
  ON public.parent_links
  FOR SELECT
  USING (
    tenant_id = public.current_user_tenant()
    AND (
      public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
      OR public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
      OR parent_id = auth.uid()
      OR student_id = auth.uid()
    )
  );

-- parent_links: allow secretary to manage links too (currently only admin)
CREATE POLICY "Secretary manage parent links"
  ON public.parent_links
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_user_tenant()
    AND public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant()
    AND public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  );
