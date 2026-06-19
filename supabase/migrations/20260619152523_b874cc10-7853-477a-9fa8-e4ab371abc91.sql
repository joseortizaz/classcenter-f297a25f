CREATE POLICY "Tenant members can view profiles in their tenant" ON public.profiles FOR SELECT TO authenticated USING (tenant_id IS NOT NULL AND tenant_id = public.current_user_tenant());

CREATE POLICY "Public can read tenant assets" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'tenant-assets');