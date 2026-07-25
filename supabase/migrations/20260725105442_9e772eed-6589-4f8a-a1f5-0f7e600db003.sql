
-- 1) Tenants: fiscal fields
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS ncf_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS rnc text,
  ADD COLUMN IF NOT EXISTS fiscal_name text;

-- 2) NCF sequences
CREATE TABLE IF NOT EXISTS public.ncf_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  ncf_type text NOT NULL,
  prefix text NOT NULL,
  range_from integer NOT NULL,
  range_to integer NOT NULL,
  next_sequence integer NOT NULL,
  expires_on date,
  is_active boolean NOT NULL DEFAULT true,
  alert_threshold integer NOT NULL DEFAULT 50,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ncf_type_valid CHECK (ncf_type IN ('B01','B02','B03','B04','B11','B12','B13','B14','B15','B16','E31','E32','E33','E34','E41','E43','E44','E45','E46','E47')),
  CONSTRAINT ncf_range_valid CHECK (range_from >= 1 AND range_to >= range_from AND next_sequence >= range_from AND next_sequence <= range_to + 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS ncf_sequences_active_unique
  ON public.ncf_sequences (tenant_id, ncf_type) WHERE is_active;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ncf_sequences TO authenticated;
GRANT ALL ON public.ncf_sequences TO service_role;

ALTER TABLE public.ncf_sequences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage own ncf sequences" ON public.ncf_sequences
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TRIGGER trg_ncf_sequences_updated
  BEFORE UPDATE ON public.ncf_sequences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3) Invoices: NCF columns
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS ncf text,
  ADD COLUMN IF NOT EXISTS ncf_type text,
  ADD COLUMN IF NOT EXISTS ncf_sequence_id uuid REFERENCES public.ncf_sequences(id);

CREATE UNIQUE INDEX IF NOT EXISTS invoices_ncf_unique
  ON public.invoices (tenant_id, ncf) WHERE ncf IS NOT NULL;

-- 4) next_ncf function (atomic increment)
CREATE OR REPLACE FUNCTION public.next_ncf(_tenant uuid, _type text)
RETURNS TABLE(ncf text, sequence_id uuid, ncf_type text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ncf_sequences%ROWTYPE;
  v_seq int;
BEGIN
  SELECT * INTO v_row FROM public.ncf_sequences
    WHERE tenant_id = _tenant AND ncf_type = _type AND is_active
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No hay secuencia NCF activa para el tipo %', _type;
  END IF;
  IF v_row.expires_on IS NOT NULL AND v_row.expires_on < CURRENT_DATE THEN
    RAISE EXCEPTION 'La secuencia NCF % está vencida (%).', v_row.ncf_type, v_row.expires_on;
  END IF;
  IF v_row.next_sequence > v_row.range_to THEN
    RAISE EXCEPTION 'La secuencia NCF % está agotada.', v_row.ncf_type;
  END IF;
  v_seq := v_row.next_sequence;
  UPDATE public.ncf_sequences
    SET next_sequence = v_seq + 1, updated_at = now()
    WHERE id = v_row.id;
  ncf := v_row.prefix || lpad(v_seq::text, 8, '0');
  sequence_id := v_row.id;
  ncf_type := v_row.ncf_type;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.next_ncf(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_ncf(uuid, text) TO service_role;

-- 5) Email queue
CREATE TABLE IF NOT EXISTS public.email_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  to_email text NOT NULL,
  kind text NOT NULL,
  subject text NOT NULL,
  html text NOT NULL,
  idempotency_key text,
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_queue_pending_idx
  ON public.email_queue (scheduled_for) WHERE sent_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS email_queue_idem_unique
  ON public.email_queue (idempotency_key) WHERE idempotency_key IS NOT NULL;

GRANT ALL ON public.email_queue TO service_role;
ALTER TABLE public.email_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read own tenant email queue" ON public.email_queue
  FOR SELECT TO authenticated
  USING (tenant_id IS NOT NULL AND public.has_role(auth.uid(), tenant_id, 'admin'));

-- 6) Email log
CREATE TABLE IF NOT EXISTS public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  user_id uuid,
  to_email text NOT NULL,
  kind text NOT NULL,
  subject text NOT NULL,
  provider_id text,
  status text NOT NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_log_tenant_created_idx
  ON public.email_log (tenant_id, created_at DESC);

GRANT ALL ON public.email_log TO service_role;
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read own tenant email log" ON public.email_log
  FOR SELECT TO authenticated
  USING (tenant_id IS NOT NULL AND public.has_role(auth.uid(), tenant_id, 'admin'));
