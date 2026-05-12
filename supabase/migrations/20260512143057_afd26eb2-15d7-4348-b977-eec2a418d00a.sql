ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'product'
  CHECK (kind IN ('product','service'));

CREATE INDEX IF NOT EXISTS shop_products_user_kind_idx
  ON public.shop_products (user_id, kind, active);