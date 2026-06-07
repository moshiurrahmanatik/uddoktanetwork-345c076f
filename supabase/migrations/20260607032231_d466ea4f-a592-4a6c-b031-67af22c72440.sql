-- Multi-consumable mapping per product (one service can consume both paper + ink etc.)
CREATE TABLE public.shop_product_consumables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  product_id uuid NOT NULL,
  consumable_id uuid NOT NULL,
  qty_per_unit numeric NOT NULL DEFAULT 0,
  manual_select boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, consumable_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_product_consumables TO authenticated;
GRANT ALL ON public.shop_product_consumables TO service_role;

ALTER TABLE public.shop_product_consumables ENABLE ROW LEVEL SECURITY;

CREATE POLICY "shop_product_consumables select" ON public.shop_product_consumables
  FOR SELECT USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_product_consumables insert" ON public.shop_product_consumables
  FOR INSERT WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_product_consumables update" ON public.shop_product_consumables
  FOR UPDATE USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_product_consumables delete" ON public.shop_product_consumables
  FOR DELETE USING (((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX shop_product_consumables_product_idx ON public.shop_product_consumables(product_id);
CREATE INDEX shop_product_consumables_user_idx ON public.shop_product_consumables(user_id);

-- Per-sale-item override (e.g. user manually chose 2 photo sheets used for this print job)
ALTER TABLE public.shop_sale_items
  ADD COLUMN IF NOT EXISTS extra_consumables jsonb NOT NULL DEFAULT '[]'::jsonb;
