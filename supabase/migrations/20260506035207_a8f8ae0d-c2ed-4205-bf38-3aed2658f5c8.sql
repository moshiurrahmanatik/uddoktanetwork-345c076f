
-- 1. Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "users see own roles" ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins manage roles" ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. Status enum + profiles
CREATE TYPE public.account_status AS ENUM ('pending', 'approved', 'rejected', 'banned');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  phone text,
  payment_method text,
  payment_reference text,
  payment_screenshot_url text,
  status public.account_status NOT NULL DEFAULT 'pending',
  notes text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "self read profile" ON public.profiles FOR SELECT
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "self update profile" ON public.profiles FOR UPDATE
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin insert profile" ON public.profiles FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete profile" ON public.profiles FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Auto-create profile + role on signup. Admin email auto-approved.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF lower(NEW.email) = 'moshiuratik@gmail.com' THEN
    INSERT INTO public.profiles (user_id, email, full_name, status, reviewed_at)
      VALUES (NEW.id, NEW.email, 'Main Admin', 'approved', now());
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
      ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
      ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.profiles (user_id, email, status)
      VALUES (NEW.id, NEW.email, 'pending');
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Helper: is user approved?
CREATE OR REPLACE FUNCTION public.is_approved(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _user_id AND status = 'approved')
$$;

-- 5. Tighten existing tables' RLS: only approved users (or admins) can use them
DROP POLICY IF EXISTS "own birth select" ON public.birth_records;
DROP POLICY IF EXISTS "own birth insert" ON public.birth_records;
DROP POLICY IF EXISTS "own birth update" ON public.birth_records;
DROP POLICY IF EXISTS "own birth delete" ON public.birth_records;

CREATE POLICY "birth select" ON public.birth_records FOR SELECT
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "birth insert" ON public.birth_records FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.is_approved(auth.uid()));
CREATE POLICY "birth update" ON public.birth_records FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "birth delete" ON public.birth_records FOR DELETE
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "own voter select" ON public.voter_records;
DROP POLICY IF EXISTS "own voter insert" ON public.voter_records;
DROP POLICY IF EXISTS "own voter update" ON public.voter_records;
DROP POLICY IF EXISTS "own voter delete" ON public.voter_records;

CREATE POLICY "voter select" ON public.voter_records FOR SELECT
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "voter insert" ON public.voter_records FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.is_approved(auth.uid()));
CREATE POLICY "voter update" ON public.voter_records FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "voter delete" ON public.voter_records FOR DELETE
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "own uploads select" ON public.uploads;
DROP POLICY IF EXISTS "own uploads insert" ON public.uploads;
DROP POLICY IF EXISTS "own uploads update" ON public.uploads;
DROP POLICY IF EXISTS "own uploads delete" ON public.uploads;

CREATE POLICY "uploads select" ON public.uploads FOR SELECT
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "uploads insert" ON public.uploads FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.is_approved(auth.uid()));
CREATE POLICY "uploads update" ON public.uploads FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "uploads delete" ON public.uploads FOR DELETE
  USING ((auth.uid() = user_id AND public.is_approved(auth.uid())) OR public.has_role(auth.uid(), 'admin'));

-- 6. Storage bucket for payment screenshots (private)
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', false)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "user upload own proof" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "user read own proof" ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-proofs' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "user update own proof" ON storage.objects FOR UPDATE
  USING (bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "admin delete proof" ON storage.objects FOR DELETE
  USING (bucket_id = 'payment-proofs' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin')));
