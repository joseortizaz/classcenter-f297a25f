ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS tenants_archived_at_idx ON public.tenants (archived_at);