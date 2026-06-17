
CREATE TABLE public.fee_concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'DOP',
  periodicity text NOT NULL DEFAULT 'one_time' CHECK (periodicity IN ('one_time','monthly','annual')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fee_concepts TO authenticated;
GRANT ALL ON public.fee_concepts TO service_role;
ALTER TABLE public.fee_concepts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant read fee_concepts" ON public.fee_concepts FOR SELECT TO authenticated
  USING (tenant_id = public.current_user_tenant());
CREATE POLICY "admin manage fee_concepts" ON public.fee_concepts FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE TRIGGER trg_fee_concepts_updated BEFORE UPDATE ON public.fee_concepts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_id uuid REFERENCES public.academic_periods(id) ON DELETE SET NULL,
  number text NOT NULL,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date NOT NULL,
  currency text NOT NULL DEFAULT 'DOP',
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL DEFAULT 0,
  paid_amount numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partial','paid','overdue','cancelled')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own invoices" ON public.invoices FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND (
      public.has_role(auth.uid(), tenant_id, 'admin')
      OR student_id = auth.uid()
      OR public.is_parent_of(auth.uid(), student_id)
    )
  );
CREATE POLICY "admin manage invoices" ON public.invoices FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE TRIGGER trg_invoices_updated BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_invoices_student ON public.invoices(student_id);
CREATE INDEX idx_invoices_tenant_status ON public.invoices(tenant_id, status);

CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  fee_concept_id uuid REFERENCES public.fee_concepts(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit_amount numeric(12,2) NOT NULL,
  line_total numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read items via invoice" ON public.invoice_items FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND EXISTS (
      SELECT 1 FROM public.invoices i WHERE i.id = invoice_id AND (
        public.has_role(auth.uid(), i.tenant_id, 'admin')
        OR i.student_id = auth.uid()
        OR public.is_parent_of(auth.uid(), i.student_id)
      )
    )
  );
CREATE POLICY "admin manage items" ON public.invoice_items FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'DOP',
  method text NOT NULL CHECK (method IN ('cash','transfer','card','check','other')),
  reference text,
  paid_at date NOT NULL DEFAULT CURRENT_DATE,
  receipt_path text,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read payments via invoice" ON public.payments FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_user_tenant() AND EXISTS (
      SELECT 1 FROM public.invoices i WHERE i.id = invoice_id AND (
        public.has_role(auth.uid(), i.tenant_id, 'admin')
        OR i.student_id = auth.uid()
        OR public.is_parent_of(auth.uid(), i.student_id)
      )
    )
  );
CREATE POLICY "admin manage payments" ON public.payments FOR ALL TO authenticated
  USING (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'))
  WITH CHECK (tenant_id = public.current_user_tenant() AND public.has_role(auth.uid(), tenant_id, 'admin'));
CREATE INDEX idx_payments_invoice ON public.payments(invoice_id);

INSERT INTO public.fee_concepts (tenant_id, code, name, amount, currency, periodicity)
SELECT id, 'MAT-2025', 'Matrícula 2025-2026', 5000, 'DOP', 'one_time' FROM public.tenants WHERE slug = 'demo'
ON CONFLICT DO NOTHING;
INSERT INTO public.fee_concepts (tenant_id, code, name, amount, currency, periodicity)
SELECT id, 'MEN', 'Mensualidad', 3500, 'DOP', 'monthly' FROM public.tenants WHERE slug = 'demo'
ON CONFLICT DO NOTHING;
INSERT INTO public.fee_concepts (tenant_id, code, name, amount, currency, periodicity)
SELECT id, 'TRA', 'Transporte', 2000, 'DOP', 'monthly' FROM public.tenants WHERE slug = 'demo'
ON CONFLICT DO NOTHING;
