
-- Trámites / solicitudes (constancias, transferencias, cartas, etc.)
CREATE TABLE public.secretary_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  student_id uuid NOT NULL,
  requested_by uuid NOT NULL,
  request_type text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending',
  resolution_notes text,
  document_url text,
  processed_by uuid,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.secretary_requests TO authenticated;
GRANT ALL ON public.secretary_requests TO service_role;

ALTER TABLE public.secretary_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Solicitantes ven sus solicitudes"
  ON public.secretary_requests FOR SELECT
  USING (
    tenant_id = current_user_tenant() AND (
      requested_by = auth.uid()
      OR student_id = auth.uid()
      OR is_parent_of(auth.uid(), student_id)
      OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
      OR has_role(auth.uid(), tenant_id, 'admin'::app_role)
      OR has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
    )
  );

CREATE POLICY "Padres y estudiantes crean solicitudes"
  ON public.secretary_requests FOR INSERT
  WITH CHECK (
    tenant_id = current_user_tenant()
    AND requested_by = auth.uid()
    AND (
      student_id = auth.uid()
      OR is_parent_of(auth.uid(), student_id)
      OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
      OR has_role(auth.uid(), tenant_id, 'admin'::app_role)
    )
  );

CREATE POLICY "Secretaria y admin procesan"
  ON public.secretary_requests FOR UPDATE
  USING (
    tenant_id = current_user_tenant() AND (
      has_role(auth.uid(), tenant_id, 'secretary'::app_role)
      OR has_role(auth.uid(), tenant_id, 'admin'::app_role)
      OR has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
    )
  );

CREATE POLICY "Secretaria y admin eliminan"
  ON public.secretary_requests FOR DELETE
  USING (
    tenant_id = current_user_tenant() AND (
      has_role(auth.uid(), tenant_id, 'secretary'::app_role)
      OR has_role(auth.uid(), tenant_id, 'admin'::app_role)
    )
  );

CREATE TRIGGER set_secretary_requests_updated_at
  BEFORE UPDATE ON public.secretary_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Extender políticas de anuncios para incluir secretaria
DROP POLICY IF EXISTS "Admins gestionan avisos del colegio" ON public.announcements;
CREATE POLICY "Staff gestiona avisos del colegio"
  ON public.announcements FOR ALL
  USING (
    has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
    OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  )
  WITH CHECK (
    has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
    OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  );

-- Extender políticas de eventos
DROP POLICY IF EXISTS "Admins gestionan eventos" ON public.tenant_events;
DROP POLICY IF EXISTS "Eventos publicados son públicos" ON public.tenant_events;

CREATE POLICY "Staff gestiona eventos"
  ON public.tenant_events FOR ALL
  USING (
    has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR is_super_admin(auth.uid())
    OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  )
  WITH CHECK (
    has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR is_super_admin(auth.uid())
    OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  );

CREATE POLICY "Eventos publicados son públicos"
  ON public.tenant_events FOR SELECT
  USING (
    is_published = true
    OR has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR is_super_admin(auth.uid())
    OR has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  );
