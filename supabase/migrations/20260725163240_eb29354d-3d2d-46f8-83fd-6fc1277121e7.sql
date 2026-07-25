
-- Announcements: restrict public policy to community-wide (audience_roles NULL/empty)
DROP POLICY IF EXISTS "Avisos vigentes son públicos" ON public.announcements;

CREATE POLICY "Avisos públicos vigentes sin audiencia"
ON public.announcements
FOR SELECT
TO anon, authenticated
USING (
  ((expires_at IS NULL) OR (expires_at > now()))
  AND (audience_roles IS NULL OR array_length(audience_roles, 1) IS NULL)
);

CREATE POLICY "Usuarios ven avisos dirigidos a su rol"
ON public.announcements
FOR SELECT
TO authenticated
USING (
  ((expires_at IS NULL) OR (expires_at > now()))
  AND audience_roles IS NOT NULL
  AND array_length(audience_roles, 1) IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = announcements.tenant_id
      AND ur.role = ANY(announcements.audience_roles)
  )
);

-- Storage: remove blanket public read on tenant-assets.
-- Landing images use long-lived signed URLs, which bypass RLS and continue to work.
DROP POLICY IF EXISTS "Public can read tenant assets" ON storage.objects;
