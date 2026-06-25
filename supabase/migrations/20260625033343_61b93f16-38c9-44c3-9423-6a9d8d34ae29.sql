
-- =================== CONSENT REQUESTS ===================
CREATE TABLE public.consent_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  category text,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  due_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consent_requests TO authenticated;
GRANT ALL ON public.consent_requests TO service_role;
ALTER TABLE public.consent_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY cr_select ON public.consent_requests FOR SELECT
  USING (
    tenant_id = current_user_tenant() AND (
      has_role(auth.uid(), tenant_id, 'admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'super_admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'teacher'::app_role) OR
      has_role(auth.uid(), tenant_id, 'parent'::app_role)
    )
  );
CREATE POLICY cr_insert ON public.consent_requests FOR INSERT
  WITH CHECK (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'admin'::app_role));
CREATE POLICY cr_update ON public.consent_requests FOR UPDATE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'admin'::app_role));
CREATE POLICY cr_delete ON public.consent_requests FOR DELETE
  USING (tenant_id = current_user_tenant() AND has_role(auth.uid(), tenant_id, 'admin'::app_role));

CREATE TRIGGER cr_updated_at BEFORE UPDATE ON public.consent_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =================== CONSENT RESPONSES ===================
CREATE TABLE public.consent_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  request_id uuid NOT NULL REFERENCES public.consent_requests(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  parent_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved','denied')),
  signature_name text NOT NULL,
  notes text,
  signed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, student_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consent_responses TO authenticated;
GRANT ALL ON public.consent_responses TO service_role;
ALTER TABLE public.consent_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY cres_select ON public.consent_responses FOR SELECT
  USING (
    tenant_id = current_user_tenant() AND (
      parent_id = auth.uid() OR
      has_role(auth.uid(), tenant_id, 'admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'super_admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'teacher'::app_role)
    )
  );
CREATE POLICY cres_insert ON public.consent_responses FOR INSERT
  WITH CHECK (
    tenant_id = current_user_tenant() AND
    parent_id = auth.uid() AND
    is_parent_of(auth.uid(), student_id)
  );
CREATE POLICY cres_update ON public.consent_responses FOR UPDATE
  USING (parent_id = auth.uid());

CREATE TRIGGER cres_updated_at BEFORE UPDATE ON public.consent_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =================== ABSENCE JUSTIFICATIONS ===================
CREATE TABLE public.absence_justifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  student_id uuid NOT NULL,
  parent_id uuid NOT NULL,
  absence_date date NOT NULL,
  reason text NOT NULL,
  attachment_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by uuid,
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.absence_justifications TO authenticated;
GRANT ALL ON public.absence_justifications TO service_role;
ALTER TABLE public.absence_justifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY aj_select ON public.absence_justifications FOR SELECT
  USING (
    tenant_id = current_user_tenant() AND (
      parent_id = auth.uid() OR
      student_id = auth.uid() OR
      has_role(auth.uid(), tenant_id, 'admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'super_admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'teacher'::app_role)
    )
  );
CREATE POLICY aj_insert ON public.absence_justifications FOR INSERT
  WITH CHECK (
    tenant_id = current_user_tenant() AND
    parent_id = auth.uid() AND
    is_parent_of(auth.uid(), student_id)
  );
CREATE POLICY aj_update_parent ON public.absence_justifications FOR UPDATE
  USING (parent_id = auth.uid() AND status = 'pending');
CREATE POLICY aj_update_staff ON public.absence_justifications FOR UPDATE
  USING (
    tenant_id = current_user_tenant() AND (
      has_role(auth.uid(), tenant_id, 'admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'teacher'::app_role)
    )
  );

CREATE TRIGGER aj_updated_at BEFORE UPDATE ON public.absence_justifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX aj_student_date_idx ON public.absence_justifications(student_id, absence_date);

-- =================== APPOINTMENT REQUESTS ===================
CREATE TABLE public.appointment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  parent_id uuid NOT NULL,
  student_id uuid NOT NULL,
  target_user_id uuid NOT NULL,
  target_role text NOT NULL CHECK (target_role IN ('teacher','psychologist')),
  subject text NOT NULL,
  reason text,
  modality text NOT NULL DEFAULT 'in_person' CHECK (modality IN ('in_person','virtual','phone')),
  preferred_at timestamptz NOT NULL,
  alternative_at timestamptz,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rescheduled','declined','cancelled','completed')),
  confirmed_at timestamptz,
  staff_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointment_requests TO authenticated;
GRANT ALL ON public.appointment_requests TO service_role;
ALTER TABLE public.appointment_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY ar_select ON public.appointment_requests FOR SELECT
  USING (
    tenant_id = current_user_tenant() AND (
      parent_id = auth.uid() OR
      target_user_id = auth.uid() OR
      has_role(auth.uid(), tenant_id, 'admin'::app_role) OR
      has_role(auth.uid(), tenant_id, 'super_admin'::app_role)
    )
  );
CREATE POLICY ar_insert ON public.appointment_requests FOR INSERT
  WITH CHECK (
    tenant_id = current_user_tenant() AND
    parent_id = auth.uid() AND
    is_parent_of(auth.uid(), student_id)
  );
CREATE POLICY ar_update_parent ON public.appointment_requests FOR UPDATE
  USING (parent_id = auth.uid() AND status IN ('pending','accepted','rescheduled'));
CREATE POLICY ar_update_staff ON public.appointment_requests FOR UPDATE
  USING (
    tenant_id = current_user_tenant() AND (
      target_user_id = auth.uid() OR
      has_role(auth.uid(), tenant_id, 'admin'::app_role)
    )
  );

CREATE TRIGGER ar_updated_at BEFORE UPDATE ON public.appointment_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX ar_target_idx ON public.appointment_requests(target_user_id, status);
CREATE INDEX ar_parent_idx ON public.appointment_requests(parent_id, status);
