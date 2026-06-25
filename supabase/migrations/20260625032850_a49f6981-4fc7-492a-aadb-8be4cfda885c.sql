
-- =================== ASSESSMENT TEMPLATES ===================
CREATE TABLE public.wellbeing_assessment_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  category text,
  scoring_method text DEFAULT 'sum',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  interpretation jsonb DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wellbeing_assessment_templates TO authenticated;
GRANT ALL ON public.wellbeing_assessment_templates TO service_role;
ALTER TABLE public.wellbeing_assessment_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY wb_tpl_select ON public.wellbeing_assessment_templates FOR SELECT
  USING (tenant_id = current_user_tenant() AND (
    has_role(auth.uid(), tenant_id, 'psychologist'::app_role) OR
    has_role(auth.uid(), tenant_id, 'admin'::app_role) OR
    has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
  ));
CREATE POLICY wb_tpl_insert ON public.wellbeing_assessment_templates FOR INSERT
  WITH CHECK (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_tpl_update ON public.wellbeing_assessment_templates FOR UPDATE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_tpl_delete ON public.wellbeing_assessment_templates FOR DELETE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));

CREATE TRIGGER wb_tpl_updated_at BEFORE UPDATE ON public.wellbeing_assessment_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =================== ASSESSMENT RESPONSES ===================
CREATE TABLE public.wellbeing_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.wellbeing_students(id) ON DELETE CASCADE,
  template_id uuid NOT NULL REFERENCES public.wellbeing_assessment_templates(id) ON DELETE RESTRICT,
  applied_on date NOT NULL DEFAULT CURRENT_DATE,
  responses jsonb NOT NULL DEFAULT '{}'::jsonb,
  score numeric,
  interpretation text,
  notes text,
  applied_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wellbeing_assessments TO authenticated;
GRANT ALL ON public.wellbeing_assessments TO service_role;
ALTER TABLE public.wellbeing_assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY wb_assess_select ON public.wellbeing_assessments FOR SELECT
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_assess_insert ON public.wellbeing_assessments FOR INSERT
  WITH CHECK (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_assess_update ON public.wellbeing_assessments FOR UPDATE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_assess_delete ON public.wellbeing_assessments FOR DELETE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));

CREATE TRIGGER wb_assess_updated_at BEFORE UPDATE ON public.wellbeing_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =================== APPOINTMENTS / AGENDA ===================
CREATE TABLE public.wellbeing_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  student_id uuid REFERENCES public.wellbeing_students(id) ON DELETE SET NULL,
  title text NOT NULL,
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 45,
  location text,
  modality text DEFAULT 'in_person',
  status text NOT NULL DEFAULT 'scheduled',
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wellbeing_appointments TO authenticated;
GRANT ALL ON public.wellbeing_appointments TO service_role;
ALTER TABLE public.wellbeing_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY wb_appt_select ON public.wellbeing_appointments FOR SELECT
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_appt_insert ON public.wellbeing_appointments FOR INSERT
  WITH CHECK (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_appt_update ON public.wellbeing_appointments FOR UPDATE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));
CREATE POLICY wb_appt_delete ON public.wellbeing_appointments FOR DELETE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'psychologist'::app_role));

CREATE TRIGGER wb_appt_updated_at BEFORE UPDATE ON public.wellbeing_appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX wb_appt_scheduled_idx ON public.wellbeing_appointments(tenant_id, scheduled_at);
CREATE INDEX wb_assess_student_idx ON public.wellbeing_assessments(tenant_id, student_id);
