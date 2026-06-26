
-- Enum for referral reasons
DO $$ BEGIN
  CREATE TYPE public.teacher_referral_reason AS ENUM (
    'comportamiento_agresivo',
    'desatencion',
    'dificultades_aprendizaje',
    'otro'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.teacher_referral_status AS ENUM ('pending', 'in_review', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.teacher_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  grade_level text,
  section text,
  reason public.teacher_referral_reason NOT NULL,
  reason_description text NOT NULL,
  actions_taken text,
  results_obtained text,
  status public.teacher_referral_status NOT NULL DEFAULT 'pending',
  psychologist_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_referrals TO authenticated;
GRANT ALL ON public.teacher_referrals TO service_role;

ALTER TABLE public.teacher_referrals ENABLE ROW LEVEL SECURITY;

-- Teachers see and create their own referrals (within their tenant)
CREATE POLICY "Teachers manage own referrals"
ON public.teacher_referrals FOR SELECT TO authenticated
USING (
  tenant_id = public.current_user_tenant()
  AND (
    created_by = auth.uid()
    OR public.has_role(auth.uid(), tenant_id, 'psychologist'::app_role)
    OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR public.has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
  )
);

CREATE POLICY "Teachers insert referrals"
ON public.teacher_referrals FOR INSERT TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant()
  AND created_by = auth.uid()
  AND public.has_role(auth.uid(), tenant_id, 'teacher'::app_role)
);

CREATE POLICY "Teachers update own pending referrals"
ON public.teacher_referrals FOR UPDATE TO authenticated
USING (
  tenant_id = public.current_user_tenant()
  AND created_by = auth.uid()
  AND status = 'pending'
)
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Psychologists update referrals"
ON public.teacher_referrals FOR UPDATE TO authenticated
USING (
  tenant_id = public.current_user_tenant()
  AND (
    public.has_role(auth.uid(), tenant_id, 'psychologist'::app_role)
    OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
    OR public.has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
  )
);

CREATE TRIGGER set_updated_at_teacher_referrals
BEFORE UPDATE ON public.teacher_referrals
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS teacher_referrals_tenant_idx ON public.teacher_referrals(tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS teacher_referrals_student_idx ON public.teacher_referrals(student_id);

-- Notify psychologists when a referral is created
CREATE OR REPLACE FUNCTION public.trg_notify_teacher_referral()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_name text;
BEGIN
  SELECT full_name INTO v_student_name FROM public.profiles WHERE id = NEW.student_id;
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  SELECT NEW.tenant_id, ur.user_id, 'wellbeing',
    'Nuevo referimiento al psicólogo',
    'Estudiante: ' || COALESCE(v_student_name, 'sin nombre') || ' · Motivo: ' || NEW.reason::text,
    '/bienestar/gestion'
  FROM public.user_roles ur
  WHERE ur.tenant_id = NEW.tenant_id AND ur.role = 'psychologist';
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_teacher_referral_notify
AFTER INSERT ON public.teacher_referrals
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_teacher_referral();
