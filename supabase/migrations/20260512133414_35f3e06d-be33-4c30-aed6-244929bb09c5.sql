
-- 1) account_type on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'udyokta'
  CHECK (account_type IN ('udyokta','shop'));

-- Update handle_new_user to read account_type from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_phone      text := NULLIF(NEW.raw_user_meta_data->>'phone', '');
  v_real_email text := NULLIF(NEW.raw_user_meta_data->>'real_email', '');
  v_full_name  text := NULLIF(NEW.raw_user_meta_data->>'full_name', '');
  v_ref_code   text := NULLIF(upper(NEW.raw_user_meta_data->>'referral_code'), '');
  v_acc_type   text := COALESCE(NULLIF(NEW.raw_user_meta_data->>'account_type',''), 'udyokta');
  v_email      text := COALESCE(v_real_email, NEW.email);
  v_referrer   uuid;
  v_my_code    text := public.gen_referral_code();
BEGIN
  IF v_acc_type NOT IN ('udyokta','shop') THEN v_acc_type := 'udyokta'; END IF;

  IF v_ref_code IS NOT NULL THEN
    SELECT user_id INTO v_referrer FROM public.profiles WHERE referral_code = v_ref_code LIMIT 1;
  END IF;

  IF lower(COALESCE(v_email, '')) = 'moshiuratik@gmail.com'
     OR lower(COALESCE(NEW.email, '')) = 'moshiuratik@gmail.com' THEN
    INSERT INTO public.profiles (user_id, email, phone, full_name, status, reviewed_at, referral_code, account_type)
      VALUES (NEW.id, v_email, v_phone, COALESCE(v_full_name,'Main Admin'), 'approved', now(), v_my_code, v_acc_type)
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')  ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.profiles (user_id, email, phone, full_name, status, referral_code, referred_by, account_type)
      VALUES (NEW.id, v_email, v_phone, v_full_name, 'pending', v_my_code, v_referrer, v_acc_type)
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;

    IF v_referrer IS NOT NULL THEN
      INSERT INTO public.referrals (referrer_id, referee_id, code)
        VALUES (v_referrer, NEW.id, v_ref_code)
        ON CONFLICT (referee_id) DO NOTHING;
    END IF;
  END IF;

  INSERT INTO public.user_wallets (user_id, balance) VALUES (NEW.id, 0)
    ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$function$;

-- 2) shop_products
CREATE TABLE IF NOT EXISTS public.shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  category text,
  unit text DEFAULT 'pcs',
  cost_price numeric NOT NULL DEFAULT 0,
  sell_price numeric NOT NULL DEFAULT 0,
  stock numeric NOT NULL DEFAULT 0,
  min_stock numeric NOT NULL DEFAULT 0,
  barcode text,
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shop_products_user ON public.shop_products(user_id);
ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_products select" ON public.shop_products FOR SELECT
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_products insert" ON public.shop_products FOR INSERT
  WITH CHECK (user_id = get_data_owner(auth.uid()) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_products update" ON public.shop_products FOR UPDATE
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_products delete" ON public.shop_products FOR DELETE
  USING ((user_id = get_data_owner(auth.uid()) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_shop_products_updated BEFORE UPDATE ON public.shop_products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) shop_suppliers
CREATE TABLE IF NOT EXISTS public.shop_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  phone text,
  address text,
  due_amount numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shop_suppliers_user ON public.shop_suppliers(user_id);
ALTER TABLE public.shop_suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_suppliers select" ON public.shop_suppliers FOR SELECT
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_suppliers insert" ON public.shop_suppliers FOR INSERT
  WITH CHECK (user_id = get_data_owner(auth.uid()) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_suppliers update" ON public.shop_suppliers FOR UPDATE
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_suppliers delete" ON public.shop_suppliers FOR DELETE
  USING ((user_id = get_data_owner(auth.uid()) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_shop_suppliers_updated BEFORE UPDATE ON public.shop_suppliers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) shop_sales
CREATE TABLE IF NOT EXISTS public.shop_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sale_date date NOT NULL DEFAULT CURRENT_DATE,
  customer_name text,
  customer_phone text,
  subtotal numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  due numeric NOT NULL DEFAULT 0,
  payment_method text DEFAULT 'cash',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shop_sales_user_date ON public.shop_sales(user_id, sale_date DESC);
ALTER TABLE public.shop_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_sales select" ON public.shop_sales FOR SELECT
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_sales insert" ON public.shop_sales FOR INSERT
  WITH CHECK (user_id = get_data_owner(auth.uid()) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_sales update" ON public.shop_sales FOR UPDATE
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_sales delete" ON public.shop_sales FOR DELETE
  USING ((user_id = get_data_owner(auth.uid()) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_shop_sales_updated BEFORE UPDATE ON public.shop_sales
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) shop_sale_items
CREATE TABLE IF NOT EXISTS public.shop_sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.shop_sales(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  product_id uuid REFERENCES public.shop_products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  line_total numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shop_sale_items_sale ON public.shop_sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_shop_sale_items_user ON public.shop_sale_items(user_id);
ALTER TABLE public.shop_sale_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_sale_items select" ON public.shop_sale_items FOR SELECT
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_sale_items insert" ON public.shop_sale_items FOR INSERT
  WITH CHECK (user_id = get_data_owner(auth.uid()) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_sale_items update" ON public.shop_sale_items FOR UPDATE
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_sale_items delete" ON public.shop_sale_items FOR DELETE
  USING ((user_id = get_data_owner(auth.uid()) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(),'admin'::app_role));

-- Auto stock decrement trigger
CREATE OR REPLACE FUNCTION public.shop_apply_stock_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.product_id IS NOT NULL THEN
      UPDATE public.shop_products SET stock = stock - NEW.quantity WHERE id = NEW.product_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.product_id IS NOT NULL THEN
      UPDATE public.shop_products SET stock = stock + OLD.quantity WHERE id = OLD.product_id;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_shop_sale_items_stock
  AFTER INSERT OR DELETE ON public.shop_sale_items
  FOR EACH ROW EXECUTE FUNCTION public.shop_apply_stock_change();

-- 6) shop_expenses
CREATE TABLE IF NOT EXISTS public.shop_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  category text NOT NULL DEFAULT 'other',
  amount numeric NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shop_expenses_user_date ON public.shop_expenses(user_id, expense_date DESC);
ALTER TABLE public.shop_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop_expenses select" ON public.shop_expenses FOR SELECT
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_expenses insert" ON public.shop_expenses FOR INSERT
  WITH CHECK (user_id = get_data_owner(auth.uid()) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "shop_expenses update" ON public.shop_expenses FOR UPDATE
  USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "shop_expenses delete" ON public.shop_expenses FOR DELETE
  USING ((user_id = get_data_owner(auth.uid()) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_shop_expenses_updated BEFORE UPDATE ON public.shop_expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
