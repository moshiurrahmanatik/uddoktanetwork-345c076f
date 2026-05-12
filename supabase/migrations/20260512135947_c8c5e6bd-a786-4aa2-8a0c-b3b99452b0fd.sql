CREATE UNIQUE INDEX IF NOT EXISTS shop_products_user_barcode_uniq
  ON public.shop_products (user_id, barcode)
  WHERE barcode IS NOT NULL;