-- Audit log table for super admin actions
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can view audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE INDEX audit_logs_created_at_idx ON public.audit_logs (created_at DESC);
CREATE INDEX audit_logs_tenant_idx ON public.audit_logs (tenant_id, created_at DESC);

-- Landing templates available to apply to tenants
CREATE TABLE public.landing_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  preview_image_url text,
  primary_color text,
  accent_color text,
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.landing_templates TO authenticated;
GRANT ALL ON public.landing_templates TO service_role;

ALTER TABLE public.landing_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view active templates"
  ON public.landing_templates FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_super_admin(auth.uid()));

CREATE TRIGGER landing_templates_updated_at
  BEFORE UPDATE ON public.landing_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed default templates
INSERT INTO public.landing_templates (name, description, primary_color, accent_color, layout) VALUES
  ('Clásico', 'Diseño tradicional, sobrio y formal. Ideal para colegios con identidad institucional fuerte.', '#0F2A4A', '#C9A66B',
    '{"sections":["hero","news","offerings","events","testimonials","gallery","cta"],"hero_style":"split"}'::jsonb),
  ('Moderno', 'Diseño minimalista y luminoso con tipografía contemporánea.', '#1E40AF', '#F59E0B',
    '{"sections":["hero","offerings","gallery","testimonials","events","news","cta"],"hero_style":"centered"}'::jsonb),
  ('Cálido', 'Paleta cálida y acogedora, pensada para preescolar y primaria.', '#B45309', '#10B981',
    '{"sections":["hero","gallery","offerings","testimonials","news","events","cta"],"hero_style":"image-full"}'::jsonb);