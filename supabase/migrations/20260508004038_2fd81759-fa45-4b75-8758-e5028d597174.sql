
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  phone text,
  nid text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customers select" ON public.customers FOR SELECT
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "customers insert" ON public.customers FOR INSERT
  WITH CHECK ((auth.uid() = user_id) AND is_approved(auth.uid()));
CREATE POLICY "customers update" ON public.customers FOR UPDATE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "customers delete" ON public.customers FOR DELETE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER customers_updated_at BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_customers_user_id ON public.customers(user_id);
CREATE INDEX idx_customers_phone ON public.customers(user_id, phone);
