
-- Equipment table
CREATE TABLE public.shop_equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  purchase_date DATE,
  price NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_equipment TO authenticated;
GRANT ALL ON public.shop_equipment TO service_role;
ALTER TABLE public.shop_equipment ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_equipment select" ON public.shop_equipment FOR SELECT USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_equipment insert" ON public.shop_equipment FOR INSERT WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_equipment update" ON public.shop_equipment FOR UPDATE USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_equipment delete" ON public.shop_equipment FOR DELETE USING (((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

-- Consumables table
CREATE TABLE public.shop_consumables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  output_unit TEXT,
  output_per_unit NUMERIC NOT NULL DEFAULT 1,
  current_stock NUMERIC NOT NULL DEFAULT 0,
  reorder_level NUMERIC NOT NULL DEFAULT 0,
  unit_cost NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_consumables TO authenticated;
GRANT ALL ON public.shop_consumables TO service_role;
ALTER TABLE public.shop_consumables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_consumables select" ON public.shop_consumables FOR SELECT USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_consumables insert" ON public.shop_consumables FOR INSERT WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_consumables update" ON public.shop_consumables FOR UPDATE USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_consumables delete" ON public.shop_consumables FOR DELETE USING (((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

-- Consumable transactions
CREATE TABLE public.shop_consumable_txns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  consumable_id UUID NOT NULL REFERENCES public.shop_consumables(id) ON DELETE CASCADE,
  txn_date DATE NOT NULL DEFAULT CURRENT_DATE,
  txn_type TEXT NOT NULL DEFAULT 'usage',
  quantity NUMERIC NOT NULL DEFAULT 0,
  unit_cost NUMERIC NOT NULL DEFAULT 0,
  total_cost NUMERIC NOT NULL DEFAULT 0,
  reference_sale_id UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_consumable_txns TO authenticated;
GRANT ALL ON public.shop_consumable_txns TO service_role;
ALTER TABLE public.shop_consumable_txns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_consumable_txns select" ON public.shop_consumable_txns FOR SELECT USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_consumable_txns insert" ON public.shop_consumable_txns FOR INSERT WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_consumable_txns update" ON public.shop_consumable_txns FOR UPDATE USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "shop_consumable_txns delete" ON public.shop_consumable_txns FOR DELETE USING (((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

-- Extend products
ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS consumable_id UUID REFERENCES public.shop_consumables(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS consumable_qty_per_unit NUMERIC NOT NULL DEFAULT 0;

-- updated_at triggers
CREATE TRIGGER trg_shop_equipment_updated BEFORE UPDATE ON public.shop_equipment FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_shop_consumables_updated BEFORE UPDATE ON public.shop_consumables FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
