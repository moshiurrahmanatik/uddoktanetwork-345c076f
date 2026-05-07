-- Phone-first auth: make profile.phone uniquely searchable, capture phone from signup metadata,
-- and expose a SECURITY DEFINER RPC that returns the auth email for a given phone (so the
-- client can sign in by phone + password using Supabase's email/password flow underneath).

CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_unique_idx
  ON public.profiles (phone) WHERE phone IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_phone      text := NULLIF(NEW.raw_user_meta_data->>'phone', '');
  v_real_email text := NULLIF(NEW.raw_user_meta_data->>'real_email', '');
  v_full_name  text := NULLIF(NEW.raw_user_meta_data->>'full_name', '');
  v_email      text := COALESCE(v_real_email, NEW.email);
BEGIN
  IF lower(COALESCE(v_email, '')) = 'moshiuratik@gmail.com'
     OR lower(COALESCE(NEW.email, '')) = 'moshiuratik@gmail.com' THEN
    INSERT INTO public.profiles (user_id, email, phone, full_name, status, reviewed_at)
      VALUES (NEW.id, v_email, v_phone, COALESCE(v_full_name, 'Main Admin'), 'approved', now())
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')  ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.profiles (user_id, email, phone, full_name, status)
      VALUES (NEW.id, v_email, v_phone, v_full_name, 'pending')
      ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

-- Ensure profiles.user_id is unique so ON CONFLICT (user_id) works
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_user_id_key'
  ) THEN
    BEGIN
      ALTER TABLE public.profiles ADD CONSTRAINT profiles_user_id_key UNIQUE (user_id);
    EXCEPTION WHEN duplicate_table THEN NULL; END;
  END IF;
END $$;

-- Trigger (idempotent)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Lookup the auth email used by an account, given a phone number.
-- Anyone can call this (it's needed to sign in by phone), but it only ever
-- returns the synthetic auth email — never any other PII.
CREATE OR REPLACE FUNCTION public.auth_email_for_phone(p_phone text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.email
  FROM auth.users u
  JOIN public.profiles p ON p.user_id = u.id
  WHERE p.phone = p_phone
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.auth_email_for_phone(text) TO anon, authenticated;
