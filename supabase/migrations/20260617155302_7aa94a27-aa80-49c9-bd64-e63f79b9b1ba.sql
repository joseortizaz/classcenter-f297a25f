
-- Enums for wellbeing module
CREATE TYPE public.risk_level AS ENUM ('green', 'yellow', 'red');
CREATE TYPE public.referral_status AS ENUM ('pending', 'in_progress', 'completed', 'cancelled');
CREATE TYPE public.referral_type AS ENUM ('internal', 'external');

-- =======================================================================
-- wellbeing_students: ficha psicológica básica del estudiante
-- =======================================================================
CREATE TABLE public.wellbeing_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  birthdate date,
  grade text,
  section text,
  guardian_name text,
  guardian_phone text,
  guardian_email text,
  background text,
  current_risk public.risk_level NOT NULL DEFAULT 'green',
  risk_updated_at timestamptz NOT NULL DEFAULT now(),
  risk_updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wellbeing_students TO authenticated;
GRANT ALL ON public.wellbeing_students TO service_role;
ALTER TABLE public.wellbeing_students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wb_students_select" ON public.wellbeing_students FOR SELECT TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND (
    public.has_role(auth.uid(), tenant_id, 'psychologist') OR
    public.has_role(auth.uid(), tenant_id, 'admin') OR
    public.has_role(auth.uid(), tenant_id, 'super_admin')
  )
);
CREATE POLICY "wb_students_insert" ON public.wellbeing_students FOR INSERT TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant() AND (
    public.has_role(auth.uid(), tenant_id, 'psychologist') OR
    public.has_role(auth.uid(), tenant_id, 'admin')
  )
);
CREATE POLICY "wb_students_update" ON public.wellbeing_students FOR UPDATE TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND (
    public.has_role(auth.uid(), tenant_id, 'psychologist') OR
    public.has_role(auth.uid(), tenant_id, 'admin')
  )
);
CREATE POLICY "wb_students_delete" ON public.wellbeing_students FOR DELETE TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin')
);

CREATE TRIGGER set_updated_at_wb_students BEFORE UPDATE ON public.wellbeing_students
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =======================================================================
-- wellbeing_logs: bitácora cifrada (AES-256-GCM en app)
-- Solo se almacena ciphertext + iv + auth_tag. Texto claro nunca persiste.
-- =======================================================================
CREATE TABLE public.wellbeing_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.wellbeing_students(id) ON DELETE CASCADE,
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  title text NOT NULL,
  -- payload cifrado (base64)
  ciphertext text NOT NULL,
  iv text NOT NULL,
  auth_tag text NOT NULL,
  key_version int NOT NULL DEFAULT 1,
  risk_at_session public.risk_level,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wellbeing_logs TO authenticated;
GRANT ALL ON public.wellbeing_logs TO service_role;
ALTER TABLE public.wellbeing_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wb_logs_select" ON public.wellbeing_logs FOR SELECT TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist')
);
CREATE POLICY "wb_logs_insert" ON public.wellbeing_logs FOR INSERT TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist') AND
  author_id = auth.uid()
);
CREATE POLICY "wb_logs_update" ON public.wellbeing_logs FOR UPDATE TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist') AND
  author_id = auth.uid()
);
CREATE POLICY "wb_logs_delete" ON public.wellbeing_logs FOR DELETE TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist') AND
  author_id = auth.uid()
);

CREATE TRIGGER set_updated_at_wb_logs BEFORE UPDATE ON public.wellbeing_logs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =======================================================================
-- wellbeing_referrals: derivaciones internas/externas
-- =======================================================================
CREATE TABLE public.wellbeing_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.wellbeing_students(id) ON DELETE CASCADE,
  referral_type public.referral_type NOT NULL DEFAULT 'external',
  specialist_name text NOT NULL,
  specialist_contact text,
  reason text NOT NULL,
  status public.referral_status NOT NULL DEFAULT 'pending',
  notes text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wellbeing_referrals TO authenticated;
GRANT ALL ON public.wellbeing_referrals TO service_role;
ALTER TABLE public.wellbeing_referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wb_ref_select" ON public.wellbeing_referrals FOR SELECT TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist')
);
CREATE POLICY "wb_ref_cud" ON public.wellbeing_referrals FOR ALL TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist')
)
WITH CHECK (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist')
);

CREATE TRIGGER set_updated_at_wb_ref BEFORE UPDATE ON public.wellbeing_referrals
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =======================================================================
-- wellbeing_signatures: firma digital sobre documentos/derivaciones/bitácora
-- Almacena hash SHA-256 del contenido firmado + datos del firmante.
-- =======================================================================
CREATE TABLE public.wellbeing_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  subject_type text NOT NULL, -- 'referral' | 'log' | 'report'
  subject_id uuid NOT NULL,
  content_hash text NOT NULL,
  signature_image text, -- base64 PNG de la firma trazada
  signer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  signer_name text NOT NULL,
  signer_role text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.wellbeing_signatures TO authenticated;
GRANT ALL ON public.wellbeing_signatures TO service_role;
ALTER TABLE public.wellbeing_signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wb_sig_select" ON public.wellbeing_signatures FOR SELECT TO authenticated
USING (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist')
);
CREATE POLICY "wb_sig_insert" ON public.wellbeing_signatures FOR INSERT TO authenticated
WITH CHECK (
  tenant_id = public.current_user_tenant() AND
  public.has_role(auth.uid(), tenant_id, 'psychologist') AND
  signer_id = auth.uid()
);

-- Indexes
CREATE INDEX idx_wb_students_tenant ON public.wellbeing_students(tenant_id);
CREATE INDEX idx_wb_logs_student ON public.wellbeing_logs(student_id, session_date DESC);
CREATE INDEX idx_wb_ref_student ON public.wellbeing_referrals(student_id, created_at DESC);
CREATE INDEX idx_wb_sig_subject ON public.wellbeing_signatures(subject_type, subject_id);
