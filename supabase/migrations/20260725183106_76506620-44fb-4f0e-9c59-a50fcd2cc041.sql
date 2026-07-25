
-- ========== BUZÓN ANÓNIMO ==========
CREATE TABLE public.wellbeing_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  case_code_hash text NOT NULL,
  is_anonymous boolean NOT NULL DEFAULT true,
  reporter_user_id uuid,
  reporter_role text,
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'media',
  subject_type text NOT NULL DEFAULT 'unknown',
  subject_student_id uuid,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  auth_tag text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'nuevo',
  assigned_to uuid,
  closed_at timestamptz,
  closure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX wellbeing_reports_case_code_hash_idx ON public.wellbeing_reports(case_code_hash);
CREATE INDEX wellbeing_reports_tenant_status_idx ON public.wellbeing_reports(tenant_id, status);

GRANT SELECT, UPDATE ON public.wellbeing_reports TO authenticated;
GRANT ALL ON public.wellbeing_reports TO service_role;
ALTER TABLE public.wellbeing_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_read_reports" ON public.wellbeing_reports FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'psychologist') OR public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE POLICY "staff_update_reports" ON public.wellbeing_reports FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'psychologist') OR public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'psychologist') OR public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER trg_reports_upd BEFORE UPDATE ON public.wellbeing_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.wellbeing_report_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  report_id uuid NOT NULL REFERENCES public.wellbeing_reports(id) ON DELETE CASCADE,
  direction text NOT NULL,
  sender_user_id uuid,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  auth_tag text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wellbeing_report_messages_report_idx ON public.wellbeing_report_messages(report_id, created_at);
GRANT SELECT, INSERT ON public.wellbeing_report_messages TO authenticated;
GRANT ALL ON public.wellbeing_report_messages TO service_role;
ALTER TABLE public.wellbeing_report_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff_read_msg" ON public.wellbeing_report_messages FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'psychologist') OR public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE POLICY "staff_insert_msg" ON public.wellbeing_report_messages FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'psychologist') OR public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TABLE public.wellbeing_report_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  report_id uuid NOT NULL REFERENCES public.wellbeing_reports(id) ON DELETE CASCADE,
  action text NOT NULL,
  actor_id uuid,
  actor_role text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wellbeing_report_audit_report_idx ON public.wellbeing_report_audit(report_id, created_at);
GRANT SELECT ON public.wellbeing_report_audit TO authenticated;
GRANT ALL ON public.wellbeing_report_audit TO service_role;
ALTER TABLE public.wellbeing_report_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff_read_audit" ON public.wellbeing_report_audit FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'psychologist') OR public.has_role(auth.uid(), tenant_id, 'admin'));

-- ========== CALENDARIO INSTITUCIONAL ==========
CREATE TABLE public.institutional_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'otro',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  all_day boolean NOT NULL DEFAULT false,
  location text,
  color text,
  audience_roles app_role[] NOT NULL DEFAULT '{}',
  grade_levels text[] NOT NULL DEFAULT '{}',
  is_recurring boolean NOT NULL DEFAULT false,
  recurrence_rule text,
  source text NOT NULL DEFAULT 'manual',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX institutional_calendar_tenant_start_idx ON public.institutional_calendar(tenant_id, starts_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.institutional_calendar TO authenticated;
GRANT ALL ON public.institutional_calendar TO service_role;
ALTER TABLE public.institutional_calendar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_read_calendar" ON public.institutional_calendar FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant());
CREATE POLICY "admin_write_calendar" ON public.institutional_calendar FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_user_tenant()
    AND (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'secretary')));
CREATE POLICY "admin_update_calendar" ON public.institutional_calendar FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'secretary'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'secretary'));
CREATE POLICY "admin_delete_calendar" ON public.institutional_calendar FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin') OR public.has_role(auth.uid(), tenant_id, 'secretary'));

CREATE TRIGGER trg_inst_cal_upd BEFORE UPDATE ON public.institutional_calendar
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.calendar_subscription_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.calendar_subscription_tokens TO authenticated;
GRANT ALL ON public.calendar_subscription_tokens TO service_role;
ALTER TABLE public.calendar_subscription_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_own_tokens" ON public.calendar_subscription_tokens FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ========== RATE LIMIT MÍNIMO ==========
CREATE TABLE public.rate_limit_hits (
  key text NOT NULL,
  bucket_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  PRIMARY KEY (key, bucket_start)
);
GRANT ALL ON public.rate_limit_hits TO service_role;
ALTER TABLE public.rate_limit_hits ENABLE ROW LEVEL SECURITY;
-- No policies: only service_role accesses this.

CREATE OR REPLACE FUNCTION public.rate_limit_check(_key text, _window_seconds int, _max_hits int)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_bucket timestamptz := date_trunc('minute', now());
  v_hits integer;
BEGIN
  INSERT INTO public.rate_limit_hits(key, bucket_start, hits)
  VALUES (_key, v_bucket, 1)
  ON CONFLICT (key, bucket_start) DO UPDATE SET hits = public.rate_limit_hits.hits + 1
  RETURNING hits INTO v_hits;
  DELETE FROM public.rate_limit_hits WHERE bucket_start < now() - make_interval(secs => _window_seconds * 4);
  RETURN v_hits <= _max_hits;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rate_limit_check(text, int, int) FROM PUBLIC;

-- ========== FERIADOS OFICIALES RD ==========
CREATE OR REPLACE FUNCTION public.seed_official_holidays_do(_tenant uuid, _year int)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  h record;
  v_count int := 0;
  holidays constant text[][] := ARRAY[
    ['01-01','Año Nuevo'],
    ['01-06','Día de los Santos Reyes'],
    ['01-21','Día de la Altagracia'],
    ['01-26','Día de Duarte'],
    ['02-27','Día de la Independencia Nacional'],
    ['05-01','Día del Trabajo'],
    ['08-16','Día de la Restauración'],
    ['09-24','Día de las Mercedes'],
    ['11-06','Día de la Constitución'],
    ['12-25','Navidad']
  ];
  i int;
  v_date date;
BEGIN
  FOR i IN 1..array_length(holidays, 1) LOOP
    v_date := (_year::text || '-' || holidays[i][1])::date;
    IF NOT EXISTS (
      SELECT 1 FROM public.institutional_calendar
      WHERE tenant_id = _tenant AND source = 'official_holidays_do'
        AND starts_at::date = v_date
    ) THEN
      INSERT INTO public.institutional_calendar
        (tenant_id, title, category, starts_at, ends_at, all_day, source, color)
      VALUES (_tenant, holidays[i][2], 'feriado',
              (v_date::text || ' 00:00:00')::timestamptz,
              (v_date::text || ' 23:59:59')::timestamptz,
              true, 'official_holidays_do', '#dc2626');
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.seed_official_holidays_do(uuid, int) FROM PUBLIC;

-- Auto-seed on tenant creation (current year + next)
CREATE OR REPLACE FUNCTION public.trg_seed_holidays_on_tenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.seed_official_holidays_do(NEW.id, EXTRACT(YEAR FROM now())::int);
  PERFORM public.seed_official_holidays_do(NEW.id, EXTRACT(YEAR FROM now())::int + 1);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenants_seed_holidays ON public.tenants;
CREATE TRIGGER trg_tenants_seed_holidays AFTER INSERT ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.trg_seed_holidays_on_tenant();
