
-- Audiencia para comunicados masivos
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS audience_roles app_role[] NULL;

-- Re-crear trigger de notificación para respetar audiencia
CREATE OR REPLACE FUNCTION public.trg_notify_announcement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.audience_roles IS NULL OR array_length(NEW.audience_roles, 1) IS NULL THEN
    INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
    SELECT NEW.tenant_id, p.id, 'communication',
      'Anuncio: ' || NEW.title,
      left(COALESCE(NEW.body,''), 200),
      '/dashboard'
    FROM public.profiles p WHERE p.tenant_id = NEW.tenant_id;
  ELSE
    INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
    SELECT DISTINCT NEW.tenant_id, ur.user_id, 'communication',
      'Anuncio: ' || NEW.title,
      left(COALESCE(NEW.body,''), 200),
      '/dashboard'
    FROM public.user_roles ur
    WHERE ur.tenant_id = NEW.tenant_id
      AND ur.role = ANY(NEW.audience_roles);
  END IF;
  RETURN NEW;
END;
$function$;

-- Plantilla de boletín por colegio
CREATE TABLE IF NOT EXISTS public.report_card_templates (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  header_title text,
  header_subtitle text,
  logo_url text,
  scale_min numeric DEFAULT 0,
  scale_max numeric DEFAULT 100,
  passing_score numeric DEFAULT 70,
  show_attendance boolean NOT NULL DEFAULT true,
  show_conduct boolean NOT NULL DEFAULT true,
  show_observations boolean NOT NULL DEFAULT true,
  signatures jsonb NOT NULL DEFAULT '[]'::jsonb,
  footer_text text,
  grade_bands jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.report_card_templates TO authenticated;
GRANT ALL ON public.report_card_templates TO service_role;

ALTER TABLE public.report_card_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant members read report_card_templates"
ON public.report_card_templates FOR SELECT
TO authenticated
USING (tenant_id = public.current_user_tenant());

CREATE POLICY "admins manage report_card_templates"
ON public.report_card_templates FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), tenant_id, 'admin'))
WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER set_updated_at_report_card_templates
BEFORE UPDATE ON public.report_card_templates
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
