
-- 1) Class schedule
CREATE TABLE public.class_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  topic text,
  room text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX class_schedule_class_idx ON public.class_schedule(class_id, weekday, start_time);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_schedule TO authenticated;
GRANT ALL ON public.class_schedule TO service_role;

ALTER TABLE public.class_schedule ENABLE ROW LEVEL SECURITY;

CREATE POLICY "schedule_select" ON public.class_schedule FOR SELECT TO authenticated
USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.is_enrolled_in_class(auth.uid(), class_id)
  OR public.parent_has_student_in_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);
CREATE POLICY "schedule_write" ON public.class_schedule FOR ALL TO authenticated
USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
) WITH CHECK (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);

CREATE TRIGGER class_schedule_set_updated BEFORE UPDATE ON public.class_schedule
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2) Rubrics
CREATE TABLE public.rubrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  assignment_id uuid REFERENCES public.assignments(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rubrics_class_idx ON public.rubrics(class_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rubrics TO authenticated;
GRANT ALL ON public.rubrics TO service_role;

ALTER TABLE public.rubrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rubrics_select" ON public.rubrics FOR SELECT TO authenticated
USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.is_enrolled_in_class(auth.uid(), class_id)
  OR public.parent_has_student_in_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);
CREATE POLICY "rubrics_write" ON public.rubrics FOR ALL TO authenticated
USING (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
) WITH CHECK (
  public.is_teacher_of_class(auth.uid(), class_id)
  OR public.has_role(auth.uid(), tenant_id, 'admin'::app_role)
);

CREATE TRIGGER rubrics_set_updated BEFORE UPDATE ON public.rubrics
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3) Rubric criteria
CREATE TABLE public.rubric_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rubric_id uuid NOT NULL REFERENCES public.rubrics(id) ON DELETE CASCADE,
  label text NOT NULL,
  description text,
  max_points numeric NOT NULL DEFAULT 10,
  position int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rubric_criteria_rubric_idx ON public.rubric_criteria(rubric_id, position);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rubric_criteria TO authenticated;
GRANT ALL ON public.rubric_criteria TO service_role;

ALTER TABLE public.rubric_criteria ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rubric_criteria_select" ON public.rubric_criteria FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.rubrics r WHERE r.id = rubric_id AND (
  public.is_teacher_of_class(auth.uid(), r.class_id)
  OR public.is_enrolled_in_class(auth.uid(), r.class_id)
  OR public.parent_has_student_in_class(auth.uid(), r.class_id)
  OR public.has_role(auth.uid(), r.tenant_id, 'admin'::app_role)
)));
CREATE POLICY "rubric_criteria_write" ON public.rubric_criteria FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.rubrics r WHERE r.id = rubric_id AND (
  public.is_teacher_of_class(auth.uid(), r.class_id)
  OR public.has_role(auth.uid(), r.tenant_id, 'admin'::app_role)
))) WITH CHECK (EXISTS (SELECT 1 FROM public.rubrics r WHERE r.id = rubric_id AND (
  public.is_teacher_of_class(auth.uid(), r.class_id)
  OR public.has_role(auth.uid(), r.tenant_id, 'admin'::app_role)
)));

-- 4) Assignment submissions
CREATE TABLE public.assignment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  attachment_size bigint,
  external_url text,
  status text NOT NULL DEFAULT 'submitted',
  is_late boolean NOT NULL DEFAULT false,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);
CREATE INDEX submissions_assignment_idx ON public.assignment_submissions(assignment_id);
CREATE INDEX submissions_student_idx ON public.assignment_submissions(student_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignment_submissions TO authenticated;
GRANT ALL ON public.assignment_submissions TO service_role;

ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

-- Student manages own submission
CREATE POLICY "submissions_student_own" ON public.assignment_submissions FOR ALL TO authenticated
USING (student_id = auth.uid())
WITH CHECK (student_id = auth.uid());

-- Teacher of the class can read
CREATE POLICY "submissions_teacher_read" ON public.assignment_submissions FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.assignments a
  WHERE a.id = assignment_id AND public.is_teacher_of_class(auth.uid(), a.class_id)
));

-- Parent of student can read
CREATE POLICY "submissions_parent_read" ON public.assignment_submissions FOR SELECT TO authenticated
USING (public.is_parent_of(auth.uid(), student_id));

-- Admin manages
CREATE POLICY "submissions_admin_all" ON public.assignment_submissions FOR ALL TO authenticated
USING (public.has_role(auth.uid(), tenant_id, 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin'::app_role));

CREATE TRIGGER submissions_set_updated BEFORE UPDATE ON public.assignment_submissions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
