
-- =========================
-- TENANT GALLERY
-- =========================
CREATE TABLE public.tenant_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title TEXT,
  caption TEXT,
  image_url TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_gallery TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tenant_gallery TO authenticated;
GRANT ALL ON public.tenant_gallery TO service_role;
ALTER TABLE public.tenant_gallery ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Galería publicada es pública" ON public.tenant_gallery
  FOR SELECT USING (is_published = true OR public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE POLICY "Admins gestionan galería" ON public.tenant_gallery
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE INDEX idx_tenant_gallery_tenant ON public.tenant_gallery(tenant_id, sort_order);
CREATE TRIGGER trg_tenant_gallery_updated BEFORE UPDATE ON public.tenant_gallery
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- TENANT EVENTS
-- =========================
CREATE TABLE public.tenant_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  location TEXT,
  category TEXT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tenant_events TO authenticated;
GRANT ALL ON public.tenant_events TO service_role;
ALTER TABLE public.tenant_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Eventos publicados son públicos" ON public.tenant_events
  FOR SELECT USING (is_published = true OR public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE POLICY "Admins gestionan eventos" ON public.tenant_events
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE INDEX idx_tenant_events_tenant_date ON public.tenant_events(tenant_id, starts_at);
CREATE TRIGGER trg_tenant_events_updated BEFORE UPDATE ON public.tenant_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- TENANT TESTIMONIALS
-- =========================
CREATE TABLE public.tenant_testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT,
  quote TEXT NOT NULL,
  avatar_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tenant_testimonials TO authenticated;
GRANT ALL ON public.tenant_testimonials TO service_role;
ALTER TABLE public.tenant_testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Testimonios publicados son públicos" ON public.tenant_testimonials
  FOR SELECT USING (is_published = true OR public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE POLICY "Admins gestionan testimonios" ON public.tenant_testimonials
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE INDEX idx_tenant_testimonials_tenant ON public.tenant_testimonials(tenant_id, sort_order);
CREATE TRIGGER trg_tenant_testimonials_updated BEFORE UPDATE ON public.tenant_testimonials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- TENANT LANDING LAYOUT
-- =========================
CREATE TABLE public.tenant_landing_layout (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  sections_order JSONB NOT NULL DEFAULT '["hero","propuesta","avisos","galeria","eventos","noticias","testimonios","cta"]'::jsonb,
  sections_visible JSONB NOT NULL DEFAULT '{"hero":true,"propuesta":true,"avisos":true,"galeria":true,"eventos":true,"noticias":true,"testimonios":true,"cta":true}'::jsonb,
  hero_variant TEXT NOT NULL DEFAULT 'gradient',
  cta_title TEXT,
  cta_body TEXT,
  cta_button_label TEXT,
  cta_button_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_landing_layout TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tenant_landing_layout TO authenticated;
GRANT ALL ON public.tenant_landing_layout TO service_role;
ALTER TABLE public.tenant_landing_layout ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Layout es público" ON public.tenant_landing_layout
  FOR SELECT USING (true);
CREATE POLICY "Admins gestionan layout" ON public.tenant_landing_layout
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.is_super_admin(auth.uid()));
CREATE TRIGGER trg_tenant_landing_layout_updated BEFORE UPDATE ON public.tenant_landing_layout
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
