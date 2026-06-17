
-- =========================
-- ENUMS
-- =========================
CREATE TYPE public.app_role AS ENUM ('super_admin', 'admin', 'psychologist', 'teacher', 'parent', 'student');
CREATE TYPE public.school_level AS ENUM ('preescolar', 'primaria', 'secundaria', 'extracurricular');
CREATE TYPE public.urgency_level AS ENUM ('info', 'importante', 'urgente');

-- =========================
-- updated_at helper
-- =========================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- =========================
-- TENANTS
-- =========================
CREATE TABLE public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT,
  logo_url TEXT,
  hero_image_url TEXT,
  primary_color TEXT DEFAULT '#0F2A4A',
  accent_color TEXT DEFAULT '#C9A66B',
  contact_email TEXT,
  contact_phone TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenants TO anon, authenticated;
GRANT ALL ON public.tenants TO service_role;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenants son públicos para lectura" ON public.tenants FOR SELECT USING (true);
CREATE TRIGGER trg_tenants_updated BEFORE UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- PROFILES
-- =========================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  full_name TEXT,
  avatar_url TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuarios ven su propio perfil" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Usuarios actualizan su propio perfil" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Usuarios crean su propio perfil" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-crear profile en signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================
-- USER ROLES
-- =========================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, tenant_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuarios ven sus propios roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- has_role security definer
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _tenant_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND tenant_id = _tenant_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.current_user_tenant()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
$$;

-- =========================
-- NEWS
-- =========================
CREATE TABLE public.news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  excerpt TEXT,
  body TEXT,
  image_url TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.news TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.news TO authenticated;
GRANT ALL ON public.news TO service_role;
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Noticias publicadas son públicas" ON public.news FOR SELECT USING (is_published = true);
CREATE POLICY "Admins gestionan noticias del colegio" ON public.news FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'));
CREATE INDEX idx_news_tenant_published ON public.news(tenant_id, published_at DESC);
CREATE TRIGGER trg_news_updated BEFORE UPDATE ON public.news FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- ANNOUNCEMENTS
-- =========================
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  urgency urgency_level NOT NULL DEFAULT 'info',
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Avisos vigentes son públicos" ON public.announcements FOR SELECT USING (expires_at IS NULL OR expires_at > now());
CREATE POLICY "Admins gestionan avisos del colegio" ON public.announcements FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'));
CREATE INDEX idx_announcements_tenant ON public.announcements(tenant_id, created_at DESC);

-- =========================
-- ACADEMIC OFFERINGS
-- =========================
CREATE TABLE public.academic_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  level school_level NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  age_range TEXT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.academic_offerings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.academic_offerings TO authenticated;
GRANT ALL ON public.academic_offerings TO service_role;
ALTER TABLE public.academic_offerings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Oferta académica es pública" ON public.academic_offerings FOR SELECT USING (true);
CREATE POLICY "Admins gestionan oferta académica" ON public.academic_offerings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'));

-- =========================
-- ADMISSIONS INFO (1 por tenant)
-- =========================
CREATE TABLE public.admissions_info (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  intro TEXT,
  process_steps JSONB DEFAULT '[]'::jsonb,
  costs JSONB DEFAULT '[]'::jsonb,
  requirements JSONB DEFAULT '[]'::jsonb,
  contact_email TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admissions_info TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.admissions_info TO authenticated;
GRANT ALL ON public.admissions_info TO service_role;
ALTER TABLE public.admissions_info ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Info de admisiones es pública" ON public.admissions_info FOR SELECT USING (true);
CREATE POLICY "Admins gestionan admisiones" ON public.admissions_info FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'));
CREATE TRIGGER trg_admissions_updated BEFORE UPDATE ON public.admissions_info FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- INSTITUTIONAL (1 por tenant)
-- =========================
CREATE TABLE public.institutional (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  history TEXT,
  mission TEXT,
  vision TEXT,
  values_text TEXT,
  org_chart_url TEXT,
  founded_year INT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.institutional TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.institutional TO authenticated;
GRANT ALL ON public.institutional TO service_role;
ALTER TABLE public.institutional ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Info institucional es pública" ON public.institutional FOR SELECT USING (true);
CREATE POLICY "Admins gestionan institucional" ON public.institutional FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'));
CREATE TRIGGER trg_institutional_updated BEFORE UPDATE ON public.institutional FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================
-- CONTACT REQUESTS
-- =========================
CREATE TABLE public.contact_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT INSERT ON public.contact_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_requests TO authenticated;
GRANT ALL ON public.contact_requests TO service_role;
ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Cualquiera puede enviar contacto" ON public.contact_requests FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins ven contactos del colegio" ON public.contact_requests FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'super_admin'));
