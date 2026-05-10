
CREATE TABLE public.tax_records (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  upload_id uuid,
  holding_no text,
  taxpayer_name text,
  father_name text,
  address text,
  ward text,
  mobile text,
  nid text,
  total_tax numeric NOT NULL DEFAULT 0,
  paid_amount numeric NOT NULL DEFAULT 0,
  due_amount numeric NOT NULL DEFAULT 0,
  year text,
  notes text,
  source_file text,
  raw jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tax_records_user ON public.tax_records(user_id);
CREATE INDEX idx_tax_records_upload ON public.tax_records(upload_id);
CREATE INDEX idx_tax_records_holding ON public.tax_records(holding_no);

ALTER TABLE public.tax_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tax_records select" ON public.tax_records
FOR SELECT USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "tax_records insert" ON public.tax_records
FOR INSERT WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));

CREATE POLICY "tax_records update" ON public.tax_records
FOR UPDATE USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "tax_records delete" ON public.tax_records
FOR DELETE USING (((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_tax_records_updated
BEFORE UPDATE ON public.tax_records
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tax_records_set_owner
BEFORE INSERT ON public.tax_records
FOR EACH ROW EXECUTE FUNCTION public.set_user_id_to_data_owner();
