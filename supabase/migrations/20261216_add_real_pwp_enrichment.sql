ALTER TABLE public.real_pwp_records
  ADD COLUMN IF NOT EXISTS cto_name TEXT,
  ADD COLUMN IF NOT EXISTS cto_expiry DATE,
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS registered_capacity_mt NUMERIC,
  ADD COLUMN IF NOT EXISTS issued_last_12_months_mt NUMERIC,
  ADD COLUMN IF NOT EXISTS valid_from DATE,
  ADD COLUMN IF NOT EXISTS valid_until DATE,
  ADD COLUMN IF NOT EXISTS epr_category TEXT,
  ADD COLUMN IF NOT EXISTS last_enriched_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS real_pwp_records_last_enriched_idx
  ON public.real_pwp_records (last_enriched_at);
