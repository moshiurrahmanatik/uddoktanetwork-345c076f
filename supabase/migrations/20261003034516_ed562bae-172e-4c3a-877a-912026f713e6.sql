ALTER TABLE public.wallet_transactions DROP CONSTRAINT IF EXISTS wallet_transactions_kind_check;
ALTER TABLE public.wallet_transactions ADD CONSTRAINT wallet_transactions_kind_check CHECK (kind IN ('recharge','daily_fee','referral_bonus','admin_adjust','ai_photo'));

CREATE OR REPLACE FUNCTION public.charge_ai_photo(_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _price numeric := 5; _bal numeric;
BEGIN
  IF _uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'not_authenticated'); END IF;
  UPDATE public.user_wallets SET balance = balance - _price
    WHERE user_id = _uid AND balance >= _price RETURNING balance INTO _bal;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'insufficient_balance'); END IF;
  INSERT INTO public.wallet_transactions(user_id, kind, amount, balance_after, note)
    VALUES (_uid, 'ai_photo', -_price, _bal, coalesce(_note, 'AI ফটো এডিট'));
  RETURN jsonb_build_object('ok', true, 'balance', _bal, 'charged', _price);
END $$;
REVOKE ALL ON FUNCTION public.charge_ai_photo(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.charge_ai_photo(text) TO authenticated;