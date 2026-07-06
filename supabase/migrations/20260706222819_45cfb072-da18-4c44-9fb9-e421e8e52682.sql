CREATE OR REPLACE FUNCTION public.auto_approve_recharge(
  _request_id uuid,
  _verification_ref text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_req record;
  v_new_bal numeric;
  v_first boolean;
  v_ref record;
  v_bonus numeric;
  v_ref_bal numeric;
  v_note text;
BEGIN
  SELECT * INTO v_req FROM public.recharge_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'already %', v_req.status; END IF;

  SELECT NOT EXISTS (
    SELECT 1 FROM public.recharge_requests
    WHERE user_id = v_req.user_id AND status = 'approved' AND id <> v_req.id
  ) INTO v_first;

  INSERT INTO public.user_wallets(user_id, balance) VALUES (v_req.user_id, 0)
    ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.user_wallets
    SET balance = balance + v_req.amount, updated_at = now()
    WHERE user_id = v_req.user_id
    RETURNING balance INTO v_new_bal;

  v_note := 'PayMon অটো ভেরিফাইড';
  IF _verification_ref IS NOT NULL THEN
    v_note := v_note || ' (ref: ' || _verification_ref || ')';
  END IF;

  INSERT INTO public.wallet_transactions(user_id, kind, amount, balance_after, note, ref_id)
    VALUES (v_req.user_id, 'recharge', v_req.amount, v_new_bal, v_note, v_req.id);

  UPDATE public.recharge_requests
    SET status = 'approved',
        reviewed_at = now(),
        reviewed_by = NULL,
        admin_notes = v_note
    WHERE id = _request_id;

  IF v_first THEN
    SELECT * INTO v_ref FROM public.referrals
      WHERE referee_id = v_req.user_id AND status = 'pending' LIMIT 1;
    IF FOUND THEN
      v_bonus := round(v_req.amount * 0.10, 2);
      INSERT INTO public.user_wallets(user_id, balance) VALUES (v_ref.referrer_id, 0)
        ON CONFLICT (user_id) DO NOTHING;
      UPDATE public.user_wallets
        SET balance = balance + v_bonus, updated_at = now()
        WHERE user_id = v_ref.referrer_id
        RETURNING balance INTO v_ref_bal;
      INSERT INTO public.wallet_transactions(user_id, kind, amount, balance_after, note, ref_id)
        VALUES (v_ref.referrer_id, 'referral_bonus', v_bonus, v_ref_bal,
                'রেফারেল বোনাস (১০%)', v_req.id);
      UPDATE public.referrals
        SET status='paid', first_recharge_id=v_req.id, bonus_amount=v_bonus, paid_at=now()
        WHERE id = v_ref.id;
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', true, 'new_balance', v_new_bal, 'referral_paid', v_first);
END;
$$;

REVOKE ALL ON FUNCTION public.auto_approve_recharge(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auto_approve_recharge(uuid, text) FROM anon;
REVOKE ALL ON FUNCTION public.auto_approve_recharge(uuid, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.auto_approve_recharge(uuid, text) TO service_role;