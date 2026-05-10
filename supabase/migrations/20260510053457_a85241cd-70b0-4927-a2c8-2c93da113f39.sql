
-- ============ Wallet / Recharge / Referral system ============

-- 1. Profiles: referral fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by uuid;

-- Generate referral code helper
CREATE OR REPLACE FUNCTION public.gen_referral_code()
RETURNS text LANGUAGE sql AS $$
  SELECT upper(substring(md5(random()::text || clock_timestamp()::text), 1, 8));
$$;

-- Backfill existing profiles
UPDATE public.profiles SET referral_code = public.gen_referral_code()
WHERE referral_code IS NULL;

-- 2. user_wallets
CREATE TABLE IF NOT EXISTS public.user_wallets (
  user_id uuid PRIMARY KEY,
  balance numeric NOT NULL DEFAULT 0,
  last_charged_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wallet self read" ON public.user_wallets
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "wallet admin write" ON public.user_wallets
  FOR ALL USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

CREATE TRIGGER update_user_wallets_updated_at
  BEFORE UPDATE ON public.user_wallets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. wallet_transactions
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('recharge','daily_fee','referral_bonus','admin_adjust')),
  amount numeric NOT NULL,
  balance_after numeric,
  note text,
  ref_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON public.wallet_transactions(user_id, created_at DESC);
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wtx self read" ON public.wallet_transactions
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));

-- 4. recharge_requests
CREATE TABLE IF NOT EXISTS public.recharge_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  method text,
  reference text,
  screenshot_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_recharge_user ON public.recharge_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recharge_status ON public.recharge_requests(status, created_at DESC);
ALTER TABLE public.recharge_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rr self insert" ON public.recharge_requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rr self read" ON public.recharge_requests
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "rr admin update" ON public.recharge_requests
  FOR UPDATE USING (public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "rr admin delete" ON public.recharge_requests
  FOR DELETE USING (public.has_role(auth.uid(),'admin'::app_role));

CREATE TRIGGER update_recharge_requests_updated_at
  BEFORE UPDATE ON public.recharge_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. referrals
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referee_id uuid NOT NULL UNIQUE,
  code text,
  first_recharge_id uuid,
  bonus_amount numeric DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_id);
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ref self read" ON public.referrals
  FOR SELECT USING (
    auth.uid() = referrer_id OR auth.uid() = referee_id OR public.has_role(auth.uid(),'admin'::app_role)
  );

-- 6. handle_new_user: assign referral_code, link referrer
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_phone      text := NULLIF(NEW.raw_user_meta_data->>'phone', '');
  v_real_email text := NULLIF(NEW.raw_user_meta_data->>'real_email', '');
  v_full_name  text := NULLIF(NEW.raw_user_meta_data->>'full_name', '');
  v_ref_code   text := NULLIF(upper(NEW.raw_user_meta_data->>'referral_code'), '');
  v_email      text := COALESCE(v_real_email, NEW.email);
  v_referrer   uuid;
  v_my_code    text := public.gen_referral_code();
BEGIN
  IF v_ref_code IS NOT NULL THEN
    SELECT user_id INTO v_referrer FROM public.profiles WHERE referral_code = v_ref_code LIMIT 1;
  END IF;

  IF lower(COALESCE(v_email, '')) = 'moshiuratik@gmail.com'
     OR lower(COALESCE(NEW.email, '')) = 'moshiuratik@gmail.com' THEN
    INSERT INTO public.profiles (user_id, email, phone, full_name, status, reviewed_at, referral_code)
      VALUES (NEW.id, v_email, v_phone, COALESCE(v_full_name,'Main Admin'), 'approved', now(), v_my_code)
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')  ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.profiles (user_id, email, phone, full_name, status, referral_code, referred_by)
      VALUES (NEW.id, v_email, v_phone, v_full_name, 'pending', v_my_code, v_referrer)
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;

    IF v_referrer IS NOT NULL THEN
      INSERT INTO public.referrals (referrer_id, referee_id, code)
        VALUES (v_referrer, NEW.id, v_ref_code)
        ON CONFLICT (referee_id) DO NOTHING;
    END IF;
  END IF;

  -- Create wallet for everyone
  INSERT INTO public.user_wallets (user_id, balance) VALUES (NEW.id, 0)
    ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Backfill wallets for existing users
INSERT INTO public.user_wallets (user_id, balance)
SELECT user_id, 0 FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

-- 7. charge_daily_fee: ৳2 per day, idempotent. Returns jsonb {ok, balance, charged}
CREATE OR REPLACE FUNCTION public.charge_daily_fee()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_fee numeric := 2;
  v_today date := (now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_wallet record;
  v_is_admin boolean;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'auth required');
  END IF;

  v_is_admin := public.has_role(v_uid, 'admin'::app_role);
  IF v_is_admin THEN
    RETURN jsonb_build_object('ok', true, 'balance', 999999, 'charged', false, 'admin', true);
  END IF;

  -- Charge the data owner's wallet (assistants share owner balance)
  v_owner := public.get_data_owner(v_uid);

  INSERT INTO public.user_wallets (user_id, balance) VALUES (v_owner, 0)
    ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_wallet FROM public.user_wallets WHERE user_id = v_owner FOR UPDATE;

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
$$;

-- 8. approve_recharge: admin-only; credits wallet, optionally pays referral
CREATE OR REPLACE FUNCTION public.approve_recharge(_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin boolean;
  v_req record;
  v_new_bal numeric;
  v_first boolean;
  v_ref record;
  v_bonus numeric;
  v_ref_bal numeric;
BEGIN
  v_admin := public.has_role(auth.uid(), 'admin'::app_role);
  IF NOT v_admin THEN RAISE EXCEPTION 'forbidden'; END IF;

  SELECT * INTO v_req FROM public.recharge_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'already %', v_req.status; END IF;

  -- Check first approved recharge for this user (referral trigger)
  SELECT NOT EXISTS (
    SELECT 1 FROM public.recharge_requests
    WHERE user_id = v_req.user_id AND status = 'approved' AND id <> v_req.id
  ) INTO v_first;

  -- Credit user wallet
  INSERT INTO public.user_wallets(user_id, balance) VALUES (v_req.user_id, 0)
    ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.user_wallets
    SET balance = balance + v_req.amount, updated_at = now()
    WHERE user_id = v_req.user_id
    RETURNING balance INTO v_new_bal;

  INSERT INTO public.wallet_transactions(user_id, kind, amount, balance_after, note, ref_id)
    VALUES (v_req.user_id, 'recharge', v_req.amount, v_new_bal, 'রিচার্জ অনুমোদিত', v_req.id);

  UPDATE public.recharge_requests
    SET status = 'approved', reviewed_at = now(), reviewed_by = auth.uid()
    WHERE id = _request_id;

  -- Referral bonus on first recharge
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

-- 9. reject_recharge
CREATE OR REPLACE FUNCTION public.reject_recharge(_request_id uuid, _notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.recharge_requests
    SET status='rejected', reviewed_at=now(), reviewed_by=auth.uid(), admin_notes=_notes
    WHERE id = _request_id AND status='pending';
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 10. Fix admin_get_overview: use accurate count(*) per public table
CREATE OR REPLACE FUNCTION public.admin_get_overview()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  result jsonb;
  tables_info jsonb := '[]'::jsonb;
  storage_info jsonb;
  db_size bigint;
  r record;
  v_count bigint;
  v_size bigint;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  SELECT pg_database_size(current_database()) INTO db_size;

  FOR r IN
    SELECT c.relname, c.oid
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r'
    ORDER BY c.relname
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', r.relname) INTO v_count;
    v_size := pg_total_relation_size(r.oid);
    tables_info := tables_info || jsonb_build_object('table', r.relname, 'rows', v_count, 'size_bytes', v_size);
  END LOOP;

  SELECT jsonb_agg(jsonb_build_object('bucket', bucket_id, 'objects', cnt, 'size_bytes', total_size))
  INTO storage_info
  FROM (
    SELECT bucket_id, count(*) AS cnt, COALESCE(sum((metadata->>'size')::bigint),0) AS total_size
    FROM storage.objects GROUP BY bucket_id
  ) s;

  result := jsonb_build_object(
    'db_size_bytes', db_size,
    'tables', COALESCE(tables_info, '[]'::jsonb),
    'storage', COALESCE(storage_info, '[]'::jsonb),
    'generated_at', now()
  );
  RETURN result;
END;
$$;
