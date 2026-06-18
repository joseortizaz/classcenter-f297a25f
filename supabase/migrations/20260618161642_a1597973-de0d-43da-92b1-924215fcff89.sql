
CREATE POLICY "Super admins manage tenant assets" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'tenant-assets' AND public.is_super_admin(auth.uid()))
  WITH CHECK (bucket_id = 'tenant-assets' AND public.is_super_admin(auth.uid()));
