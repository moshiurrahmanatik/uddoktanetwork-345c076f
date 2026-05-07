-- Daily ledger entries
CREATE TABLE public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  kind text NOT NULL CHECK (kind IN ('service','expense')),
  label text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  customer_fee numeric NOT NULL DEFAULT 0,
  govt_fee numeric NOT NULL DEFAULT 0,
  expense_amount numeric NOT NULL DEFAULT 0,
  customer_name text,
  customer_phone text,
  paid boolean NOT NULL DEFAULT true,
  due_amount numeric NOT NULL DEFAULT 0,
  application_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ledger select" ON public.ledger_entries FOR SELECT
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "ledger insert" ON public.ledger_entries FOR INSERT
  WITH CHECK ((auth.uid() = user_id) AND is_approved(auth.uid()));
CREATE POLICY "ledger update" ON public.ledger_entries FOR UPDATE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "ledger delete" ON public.ledger_entries FOR DELETE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));

CREATE INDEX idx_ledger_user_date ON public.ledger_entries (user_id, entry_date DESC);
CREATE INDEX idx_ledger_app ON public.ledger_entries (application_id);

CREATE TRIGGER ledger_set_updated BEFORE UPDATE ON public.ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Applications
CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  app_type text NOT NULL,
  custom_type text,
  applicant_name text NOT NULL,
  applicant_phone text,
  applicant_nid text,
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new','docs_collected','submitted_online','verifying','approved','delivered')),
  customer_fee numeric NOT NULL DEFAULT 0,
  govt_fee numeric NOT NULL DEFAULT 0,
  paid boolean NOT NULL DEFAULT true,
  tracking_no text,
  expected_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "applications select" ON public.applications FOR SELECT
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "applications insert" ON public.applications FOR INSERT
  WITH CHECK ((auth.uid() = user_id) AND is_approved(auth.uid()));
CREATE POLICY "applications update" ON public.applications FOR UPDATE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "applications delete" ON public.applications FOR DELETE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));

CREATE INDEX idx_apps_user_created ON public.applications (user_id, created_at DESC);
CREATE INDEX idx_apps_status ON public.applications (user_id, status);

CREATE TRIGGER apps_set_updated BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-sync application fee to ledger
CREATE OR REPLACE FUNCTION public.sync_application_to_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_label text;
  v_due numeric;
BEGIN
  v_label := COALESCE(NULLIF(NEW.custom_type,''), NEW.app_type) || ' — ' || NEW.applicant_name;
  v_due := CASE WHEN NEW.paid THEN 0 ELSE NEW.customer_fee END;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.ledger_entries
      (user_id, entry_date, kind, label, quantity, customer_fee, govt_fee,
       customer_name, customer_phone, paid, due_amount, application_id)
    VALUES
      (NEW.user_id, CURRENT_DATE, 'service', v_label, 1, NEW.customer_fee, NEW.govt_fee,
       NEW.applicant_name, NEW.applicant_phone, NEW.paid, v_due, NEW.id);
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.ledger_entries
      SET label = v_label,
          customer_fee = NEW.customer_fee,
          govt_fee = NEW.govt_fee,
          customer_name = NEW.applicant_name,
          customer_phone = NEW.applicant_phone,
          paid = NEW.paid,
          due_amount = v_due
      WHERE application_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER applications_sync_ledger
  AFTER INSERT OR UPDATE OF customer_fee, govt_fee, paid, applicant_name, applicant_phone, custom_type, app_type
  ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.sync_application_to_ledger();