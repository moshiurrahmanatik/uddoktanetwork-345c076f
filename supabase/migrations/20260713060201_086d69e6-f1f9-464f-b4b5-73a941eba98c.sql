
CREATE OR REPLACE FUNCTION public.enforce_recharge_min_amount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg jsonb;
  v_min numeric := 10;
BEGIN
  SELECT value INTO v_cfg FROM public.app_settings WHERE key = 'zinipay_config';
  IF v_cfg IS NOT NULL AND (v_cfg ? 'min_amount') THEN
    v_min := GREATEST(COALESCE((v_cfg->>'min_amount')::numeric, 10), 1);
  END IF;
  IF NEW.amount IS NULL OR NEW.amount < v_min THEN
    RAISE EXCEPTION 'কমপক্ষে ৳% রিচার্জ করতে হবে', v_min
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_recharge_min ON public.recharge_requests;
CREATE TRIGGER trg_enforce_recharge_min
  BEFORE INSERT ON public.recharge_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_recharge_min_amount();
