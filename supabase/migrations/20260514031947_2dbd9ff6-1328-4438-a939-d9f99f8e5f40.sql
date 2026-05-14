CREATE OR REPLACE FUNCTION public.sync_application_to_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_label text;
  v_due numeric;
  v_existing uuid;
  v_date date;
BEGIN
  v_label := COALESCE(NULLIF(NEW.custom_type,''), NEW.app_type) || ' — ' || NEW.applicant_name;
  v_due := CASE WHEN NEW.paid THEN 0 ELSE NEW.customer_fee END;
  v_date := COALESCE(NEW.created_at::date, CURRENT_DATE);

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.ledger_entries
      (user_id, entry_date, kind, label, quantity, customer_fee, govt_fee,
       customer_name, customer_phone, paid, due_amount, application_id)
    VALUES
      (NEW.user_id, v_date, 'service', v_label, 1, NEW.customer_fee, NEW.govt_fee,
       NEW.applicant_name, NEW.applicant_phone, NEW.paid, v_due, NEW.id);
  ELSIF TG_OP = 'UPDATE' THEN
    SELECT id INTO v_existing FROM public.ledger_entries WHERE application_id = NEW.id LIMIT 1;
    IF v_existing IS NULL THEN
      INSERT INTO public.ledger_entries
        (user_id, entry_date, kind, label, quantity, customer_fee, govt_fee,
         customer_name, customer_phone, paid, due_amount, application_id)
      VALUES
        (NEW.user_id, v_date, 'service', v_label, 1,
         NEW.customer_fee, NEW.govt_fee, NEW.applicant_name, NEW.applicant_phone, NEW.paid, v_due, NEW.id);
    ELSE
      UPDATE public.ledger_entries
        SET label = v_label,
            entry_date = v_date,
            customer_fee = NEW.customer_fee,
            govt_fee = NEW.govt_fee,
            customer_name = NEW.applicant_name,
            customer_phone = NEW.applicant_phone,
            paid = NEW.paid,
            due_amount = v_due
        WHERE id = v_existing;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;