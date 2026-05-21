ALTER TABLE public.tax_records
ADD COLUMN IF NOT EXISTS yearly_paid jsonb NOT NULL DEFAULT '{}'::jsonb;