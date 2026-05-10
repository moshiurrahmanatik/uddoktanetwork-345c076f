ALTER TABLE public.tax_records ADD COLUMN IF NOT EXISTS serial_no integer;
ALTER TABLE public.tax_records ADD COLUMN IF NOT EXISTS yearly_dues jsonb NOT NULL DEFAULT '{}'::jsonb;