
-- profiles: remove broad tenant-wide read; allow only admin/secretary cross-profile reads
DROP POLICY IF EXISTS "Tenant members can view profiles in their tenant" ON public.profiles;

CREATE POLICY "Admins and secretaries view tenant profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (
  tenant_id IS NOT NULL
  AND tenant_id = public.current_user_tenant()
  AND (
    public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  )
);

-- fee_concepts: restrict reads to admin/secretary only
DROP POLICY IF EXISTS "tenant read fee_concepts" ON public.fee_concepts;

CREATE POLICY "Admins and secretaries read fee_concepts"
ON public.fee_concepts FOR SELECT
TO authenticated
USING (
  tenant_id = public.current_user_tenant()
  AND (
    public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  )
);
