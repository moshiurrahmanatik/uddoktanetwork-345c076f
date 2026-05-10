
CREATE OR REPLACE FUNCTION public.charge_daily_fee()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_fee numeric := 2;
  v_now timestamptz := now();
  v_today date := (v_now AT TIME ZONE 'Asia/Dhaka')::date;
  v_dow int := EXTRACT(DOW FROM (v_now AT TIME ZONE 'Asia/Dhaka'))::int;
  v_wallet record;
  v_is_admin boolean;
  v_holidays jsonb;
  v_today_str text := to_char(v_today, 'YYYY-MM-DD');
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'auth required');
  END IF;

  v_is_admin := public.has_role(v_uid, 'admin'::app_role);
  IF v_is_admin THEN
    RETURN jsonb_build_object('ok', true, 'balance', 999999, 'charged', false, 'admin', true);
  END IF;

  v_owner := public.get_data_owner(v_uid);

  INSERT INTO public.user_wallets (user_id, balance) VALUES (v_owner, 0)
    ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_wallet FROM public.user_wallets WHERE user_id = v_owner FOR UPDATE;

  -- Friday holiday
  IF v_dow = 5 THEN
    RETURN jsonb_build_object('ok', true, 'balance', v_wallet.balance, 'charged', false, 'holiday', 'friday');
  END IF;

  -- Custom holiday list from app_settings: { "dates": ["2026-05-15", ...] }
  SELECT value INTO v_holidays FROM public.app_settings WHERE key = 'charge_holidays';
  IF v_holidays IS NOT NULL AND v_holidays ? 'dates'
     AND (v_holidays->'dates') @> to_jsonb(v_today_str) THEN
    RETURN jsonb_build_object('ok', true, 'balance', v_wallet.balance, 'charged', false, 'holiday', 'custom');
  END IF;

  IF v_wallet.last_charged_on = v_today THEN
    RETURN jsonb_build_object('ok', v_wallet.balance >= 0, 'balance', v_wallet.balance, 'charged', false);
  END IF;

  IF v_wallet.balance < v_fee THEN
    RETURN jsonb_build_object('ok', false, 'balance', v_wallet.balance, 'charged', false, 'error','insufficient');
  END IF;

  UPDATE public.user_wallets
    SET balance = balance - v_fee,
        last_charged_on = v_today,
        updated_at = now()
    WHERE user_id = v_owner;

  INSERT INTO public.wallet_transactions(user_id, kind, amount, balance_after, note)
    VALUES (v_owner, 'daily_fee', -v_fee, v_wallet.balance - v_fee, 'দৈনিক ব্যবহার ফি');

  RETURN jsonb_build_object('ok', true, 'balance', v_wallet.balance - v_fee, 'charged', true);
END;
$function$;
