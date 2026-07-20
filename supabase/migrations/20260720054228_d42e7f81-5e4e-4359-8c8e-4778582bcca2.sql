
-- Link applications to customers
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_applications_customer_id ON public.applications(customer_id);
CREATE INDEX IF NOT EXISTS idx_applications_user_phone ON public.applications(user_id, applicant_phone);
CREATE INDEX IF NOT EXISTS idx_ledger_application ON public.ledger_entries(application_id);
CREATE INDEX IF NOT EXISTS idx_customers_user_phone ON public.customers(user_id, phone);

-- Auto resolve/create a customer for each application on insert/update
CREATE OR REPLACE FUNCTION public.applications_link_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
  v_phone TEXT := NULLIF(TRIM(NEW.applicant_phone), '');
  v_nid   TEXT := NULLIF(TRIM(NEW.applicant_nid), '');
BEGIN
  IF NEW.customer_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF v_phone IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers
    WHERE user_id = NEW.user_id AND phone = v_phone
    ORDER BY created_at ASC LIMIT 1;
  END IF;

  IF v_customer_id IS NULL AND v_nid IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers
    WHERE user_id = NEW.user_id AND nid = v_nid
    ORDER BY created_at ASC LIMIT 1;
  END IF;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers(user_id, name, phone, nid)
    VALUES (NEW.user_id, NEW.applicant_name, v_phone, v_nid)
    RETURNING id INTO v_customer_id;
  END IF;

  NEW.customer_id := v_customer_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applications_link_customer ON public.applications;
CREATE TRIGGER trg_applications_link_customer
BEFORE INSERT ON public.applications
FOR EACH ROW EXECUTE FUNCTION public.applications_link_customer();

-- Backfill: link existing applications to customers by phone/nid, create if missing
DO $$
DECLARE r RECORD; v_cid UUID; v_phone TEXT; v_nid TEXT;
BEGIN
  FOR r IN SELECT id, user_id, applicant_name, applicant_phone, applicant_nid
           FROM public.applications WHERE customer_id IS NULL LOOP
    v_phone := NULLIF(TRIM(r.applicant_phone), '');
    v_nid   := NULLIF(TRIM(r.applicant_nid), '');
    v_cid   := NULL;
    IF v_phone IS NOT NULL THEN
      SELECT id INTO v_cid FROM public.customers WHERE user_id = r.user_id AND phone = v_phone LIMIT 1;
    END IF;
    IF v_cid IS NULL AND v_nid IS NOT NULL THEN
      SELECT id INTO v_cid FROM public.customers WHERE user_id = r.user_id AND nid = v_nid LIMIT 1;
    END IF;
    IF v_cid IS NULL THEN
      INSERT INTO public.customers(user_id, name, phone, nid)
      VALUES (r.user_id, r.applicant_name, v_phone, v_nid)
      RETURNING id INTO v_cid;
    END IF;
    UPDATE public.applications SET customer_id = v_cid WHERE id = r.id;
  END LOOP;
END $$;

-- When an application is marked delivered/paid, auto-mark related ledger as paid
CREATE OR REPLACE FUNCTION public.applications_sync_ledger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.paid IS DISTINCT FROM OLD.paid) AND NEW.paid = true THEN
    UPDATE public.ledger_entries
       SET paid = true, due_amount = 0, updated_at = now()
     WHERE application_id = NEW.id AND paid = false;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applications_sync_ledger ON public.applications;
CREATE TRIGGER trg_applications_sync_ledger
AFTER UPDATE ON public.applications
FOR EACH ROW EXECUTE FUNCTION public.applications_sync_ledger();
