-- 1) Add org-info columns for udyokta verification
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS org_name text,
  ADD COLUMN IF NOT EXISTS org_district text,
  ADD COLUMN IF NOT EXISTS org_upazila text,
  ADD COLUMN IF NOT EXISTS org_union text;

-- 2) New trigger: shop = auto-approved, referral_code = phone
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_phone      text := NULLIF(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'phone',''), '\D', '', 'g'), '');
  v_real_email text := NULLIF(NEW.raw_user_meta_data->>'real_email', '');
  v_full_name  text := NULLIF(NEW.raw_user_meta_data->>'full_name', '');
  v_ref_code_in text := NULLIF(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'referral_code',''), '\D', '', 'g'), '');
  v_acc_type   text := COALESCE(NULLIF(NEW.raw_user_meta_data->>'account_type',''), 'udyokta');
  v_email      text := COALESCE(v_real_email, NEW.email);
  v_referrer   uuid;
  v_my_code    text := COALESCE(v_phone, public.gen_referral_code());
  v_status     text;
BEGIN
  IF v_acc_type NOT IN ('udyokta','shop') THEN v_acc_type := 'udyokta'; END IF;

  IF v_ref_code_in IS NOT NULL THEN
    SELECT user_id INTO v_referrer
    FROM public.profiles
    WHERE referral_code = v_ref_code_in
       OR phone = v_ref_code_in
    LIMIT 1;
  END IF;

  IF lower(COALESCE(v_email, '')) = 'moshiuratik@gmail.com'
     OR lower(COALESCE(NEW.email, '')) = 'moshiuratik@gmail.com' THEN
    INSERT INTO public.profiles (user_id, email, phone, full_name, status, reviewed_at, referral_code, account_type)
      VALUES (NEW.id, v_email, v_phone, COALESCE(v_full_name,'Main Admin'), 'approved', now(), v_my_code, v_acc_type)
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')  ON CONFLICT DO NOTHING;
  ELSE
    -- Shop accounts get auto-approved; udyokta starts pending
    v_status := CASE WHEN v_acc_type = 'shop' THEN 'approved' ELSE 'pending' END;

    INSERT INTO public.profiles (user_id, email, phone, full_name, status, reviewed_at, referral_code, referred_by, account_type)
      VALUES (
        NEW.id, v_email, v_phone, v_full_name,
        v_status::account_status,
        CASE WHEN v_status = 'approved' THEN now() ELSE NULL END,
        v_my_code, v_referrer, v_acc_type
      )
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;

    IF v_referrer IS NOT NULL THEN
      INSERT INTO public.referrals (referrer_id, referee_id, code)
        VALUES (v_referrer, NEW.id, v_ref_code_in)
        ON CONFLICT (referee_id) DO NOTHING;
    END IF;
  END IF;

  INSERT INTO public.user_wallets (user_id, balance) VALUES (NEW.id, 0)
    ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$function$;

-- 3) Backfill: every existing profile uses phone as referral code (when phone exists)
UPDATE public.profiles
   SET referral_code = regexp_replace(phone, '\D', '', 'g')
 WHERE phone IS NOT NULL
   AND phone <> ''
   AND (referral_code IS NULL OR referral_code <> regexp_replace(phone, '\D', '', 'g'));

-- 4) Backfill: existing shop accounts auto-approved (skip banned)
UPDATE public.profiles
   SET status = 'approved'::account_status,
       reviewed_at = COALESCE(reviewed_at, now())
 WHERE account_type = 'shop'
   AND status NOT IN ('approved'::account_status, 'banned'::account_status);