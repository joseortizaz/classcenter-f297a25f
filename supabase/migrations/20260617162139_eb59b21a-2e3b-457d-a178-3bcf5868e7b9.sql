
-- ============================================================
-- Helper enums
-- ============================================================
CREATE TYPE public.attendance_status AS ENUM ('present','absent','late','excused');

-- ============================================================
-- academic_periods
-- ============================================================
CREATE TABLE public.academic_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academic_periods TO authenticated;
GRANT ALL ON public.academic_periods TO service_role;
ALTER TABLE public.academic_periods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant members read periods" ON public.academic_periods
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant());
CREATE POLICY "admins manage periods" ON public.academic_periods
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER academic_periods_set_updated_at BEFORE UPDATE ON public.academic_periods
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- subjects
-- ============================================================
CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subjects TO authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant members read subjects" ON public.subjects
  FOR SELECT TO authenticated USING (tenant_id = public.current_user_tenant());
CREATE POLICY "admins manage subjects" ON public.subjects
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER subjects_set_updated_at BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- classes
-- ============================================================
CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  period_id uuid NOT NULL REFERENCES public.academic_periods(id) ON DELETE RESTRICT,
  teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  grade_level text NOT NULL,
  section text,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classes TO authenticated;
GRANT ALL ON public.classes TO service_role;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

-- temporary permissive read until helpers exist
CREATE POLICY "tenant members read classes" ON public.classes
  FOR SELECT TO authenticated USING (tenant_id = public.current_user_tenant());
CREATE POLICY "admins manage classes" ON public.classes
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER classes_set_updated_at BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- enrollments
-- ============================================================
CREATE TABLE public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enrollments TO authenticated;
GRANT ALL ON public.enrollments TO service_role;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- parent_links
-- ============================================================
CREATE TABLE public.parent_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  relationship text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parent_links TO authenticated;
GRANT ALL ON public.parent_links TO service_role;
ALTER TABLE public.parent_links ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Security definer helpers (after tables exist)
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_teacher_of_class(_user uuid, _class uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.classes WHERE id = _class AND teacher_id = _user)
$$;

CREATE OR REPLACE FUNCTION public.is_enrolled_in_class(_user uuid, _class uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.enrollments WHERE class_id = _class AND student_id = _user)
$$;

CREATE OR REPLACE FUNCTION public.is_parent_of(_parent uuid, _student uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.parent_links WHERE parent_id = _parent AND student_id = _student)
$$;

CREATE OR REPLACE FUNCTION public.parent_has_student_in_class(_parent uuid, _class uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.parent_links pl
    JOIN public.enrollments e ON e.student_id = pl.student_id
    WHERE pl.parent_id = _parent AND e.class_id = _class
  )
$$;

-- ============================================================
-- enrollments policies
-- ============================================================
CREATE POLICY "admins manage enrollments" ON public.enrollments
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE POLICY "read enrollments scoped" ON public.enrollments
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND (
      public.has_role(auth.uid(), tenant_id, 'admin')
      OR student_id = auth.uid()
      OR public.is_teacher_of_class(auth.uid(), class_id)
      OR public.is_parent_of(auth.uid(), student_id)
    )
  );

-- ============================================================
-- parent_links policies
-- ============================================================
CREATE POLICY "admins manage parent links" ON public.parent_links
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE POLICY "read parent links scoped" ON public.parent_links
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND (
      public.has_role(auth.uid(), tenant_id, 'admin')
      OR parent_id = auth.uid()
      OR student_id = auth.uid()
    )
  );

-- ============================================================
-- assignments
-- ============================================================
CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  due_date date,
  max_score numeric(6,2) NOT NULL DEFAULT 100,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignments TO authenticated;
GRANT ALL ON public.assignments TO service_role;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read assignments scoped" ON public.assignments
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND (
      public.has_role(auth.uid(), tenant_id, 'admin')
      OR public.is_teacher_of_class(auth.uid(), class_id)
      OR public.is_enrolled_in_class(auth.uid(), class_id)
      OR public.parent_has_student_in_class(auth.uid(), class_id)
    )
  );
CREATE POLICY "teachers manage own assignments" ON public.assignments
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.is_teacher_of_class(auth.uid(), class_id))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.is_teacher_of_class(auth.uid(), class_id));
CREATE POLICY "admins manage assignments" ON public.assignments
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER assignments_set_updated_at BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- grades
-- ============================================================
CREATE TABLE public.grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score numeric(6,2) NOT NULL,
  comment text,
  graded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.grades TO authenticated;
GRANT ALL ON public.grades TO service_role;
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.class_of_assignment(_assignment uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT class_id FROM public.assignments WHERE id = _assignment
$$;

CREATE POLICY "read grades scoped" ON public.grades
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND (
      public.has_role(auth.uid(), tenant_id, 'admin')
      OR student_id = auth.uid()
      OR public.is_parent_of(auth.uid(), student_id)
      OR public.is_teacher_of_class(auth.uid(), public.class_of_assignment(assignment_id))
    )
  );
CREATE POLICY "teachers manage grades" ON public.grades
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.is_teacher_of_class(auth.uid(), public.class_of_assignment(assignment_id)))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.is_teacher_of_class(auth.uid(), public.class_of_assignment(assignment_id)));

CREATE TRIGGER grades_set_updated_at BEFORE UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- attendance
-- ============================================================
CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  status public.attendance_status NOT NULL DEFAULT 'present',
  notes text,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, student_id, date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read attendance scoped" ON public.attendance
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND (
      public.has_role(auth.uid(), tenant_id, 'admin')
      OR student_id = auth.uid()
      OR public.is_parent_of(auth.uid(), student_id)
      OR public.is_teacher_of_class(auth.uid(), class_id)
    )
  );
CREATE POLICY "teachers manage attendance" ON public.attendance
  FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.is_teacher_of_class(auth.uid(), class_id))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.is_teacher_of_class(auth.uid(), class_id));

CREATE TRIGGER attendance_set_updated_at BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- messages (simple inbox)
-- ============================================================
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  thread_id uuid NOT NULL,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject text,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "participants read messages" ON public.messages
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant() AND (sender_id = auth.uid() OR recipient_id = auth.uid()));
CREATE POLICY "send own messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_user_tenant() AND sender_id = auth.uid());
CREATE POLICY "recipient marks read" ON public.messages
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_user_tenant() AND recipient_id = auth.uid())
  WITH CHECK (tenant_id = public.current_user_tenant() AND recipient_id = auth.uid());

CREATE INDEX messages_thread_idx ON public.messages(thread_id, created_at);
CREATE INDEX messages_recipient_idx ON public.messages(recipient_id, read_at);

-- ============================================================
-- Seed demo academic data
-- ============================================================
DO $$
DECLARE
  demo_tenant uuid;
  period_id uuid;
BEGIN
  SELECT id INTO demo_tenant FROM public.tenants WHERE slug = 'demo' LIMIT 1;
  IF demo_tenant IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.academic_periods (tenant_id, name, start_date, end_date, is_active)
  VALUES (demo_tenant, 'Año Lectivo 2025-2026', '2025-08-18', '2026-06-26', true)
  RETURNING id INTO period_id;

  INSERT INTO public.subjects (tenant_id, name, code) VALUES
    (demo_tenant, 'Matemática', 'MAT'),
    (demo_tenant, 'Lengua Española', 'LEN'),
    (demo_tenant, 'Ciencias Naturales', 'CCN'),
    (demo_tenant, 'Ciencias Sociales', 'CCS'),
    (demo_tenant, 'Inglés', 'ING');
END $$;
