
CREATE TABLE public.qualitative_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_id uuid NOT NULL REFERENCES public.academic_periods(id) ON DELETE CASCADE,
  comment text NOT NULL DEFAULT '',
  strengths text,
  areas_to_improve text,
  conduct_rating text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, student_id, period_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.qualitative_comments TO authenticated;
GRANT ALL ON public.qualitative_comments TO service_role;

ALTER TABLE public.qualitative_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "qc_read" ON public.qualitative_comments
FOR SELECT TO authenticated USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
  OR public.has_role(auth.uid(), tenant_id, 'secretary'::app_role)
  OR auth.uid() = student_id
  OR public.is_parent_of(auth.uid(), student_id)
);

CREATE POLICY "qc_insert" ON public.qualitative_comments
FOR INSERT TO authenticated WITH CHECK (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);

CREATE POLICY "qc_update" ON public.qualitative_comments
FOR UPDATE TO authenticated USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
) WITH CHECK (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);

CREATE POLICY "qc_delete" ON public.qualitative_comments
FOR DELETE TO authenticated USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);

CREATE TRIGGER qc_set_updated_at BEFORE UPDATE ON public.qualitative_comments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
