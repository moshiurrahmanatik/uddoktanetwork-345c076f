ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS area text;
CREATE INDEX IF NOT EXISTS idx_customers_area ON public.customers(user_id, area);