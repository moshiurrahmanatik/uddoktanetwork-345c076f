-- =========================================================================
-- ধাপ ৪: মালিক/সহকারী মাল্টি-ইউজার + পারমিশন + অডিট লগ
-- =========================================================================

-- 1. Staff role enum
DO $$ BEGIN
  CREATE TYPE public.staff_role AS ENUM ('owner', 'assistant');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. udc_staff table
CREATE TABLE IF NOT EXISTS public.udc_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  staff_user_id uuid NOT NULL UNIQUE,
  role public.staff_role NOT NULL DEFAULT 'assistant',
  can_delete boolean NOT NULL DEFAULT false,
  can_edit_payments boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS udc_staff_owner_idx ON public.udc_staff(owner_id);

ALTER TABLE public.udc_staff ENABLE ROW LEVEL SECURITY;

-- 3. Helper functions (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.get_data_owner(_user_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT owner_id FROM public.udc_staff WHERE staff_user_id = _user_id LIMIT 1),
    _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.is_staff_of(_user_id uuid, _owner_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.udc_staff
    WHERE staff_user_id = _user_id AND owner_id = _owner_id
  )
$$;

CREATE OR REPLACE FUNCTION public.staff_can_delete(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT can_delete FROM public.udc_staff WHERE staff_user_id = _user_id LIMIT 1),
    true  -- not a staff = owner = full delete rights
  )
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role::text FROM public.udc_staff WHERE staff_user_id = auth.uid() LIMIT 1),
    'owner'
  )
$$;

-- 4. udc_staff RLS
CREATE POLICY "udc_staff owner manage" ON public.udc_staff
  FOR ALL TO public
  USING (owner_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (owner_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "udc_staff staff read own" ON public.udc_staff
  FOR SELECT TO public
  USING (staff_user_id = auth.uid());

-- 5. Update RLS on data tables: SELECT/INSERT/UPDATE use get_data_owner, DELETE uses staff_can_delete
-- Helper to apply to a table
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'applications','birth_records','voter_records','customers',
    'ledger_entries','nid_scans','uploads','vgf_programs','vgf_beneficiaries'
  ]
  LOOP
    -- drop existing policies (names vary slightly per table; gather + drop)
    EXECUTE format(
      'DO $inner$ DECLARE p record; BEGIN
         FOR p IN SELECT policyname FROM pg_policies WHERE schemaname=''public'' AND tablename=%L
         LOOP EXECUTE format(''DROP POLICY IF EXISTS %%I ON public.%I'', p.policyname); END LOOP;
       END $inner$;', t, t
    );

    EXECUTE format($f$
      CREATE POLICY "%1$s select" ON public.%1$I FOR SELECT TO public
        USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
    $f$, t);

    EXECUTE format($f$
      CREATE POLICY "%1$s insert" ON public.%1$I FOR INSERT TO public
        WITH CHECK (user_id = get_data_owner(auth.uid()) AND is_approved(get_data_owner(auth.uid())));
    $f$, t);

    EXECUTE format($f$
      CREATE POLICY "%1$s update" ON public.%1$I FOR UPDATE TO public
        USING (user_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));
    $f$, t);

    EXECUTE format($f$
      CREATE POLICY "%1$s delete" ON public.%1$I FOR DELETE TO public
        USING (
          (user_id = get_data_owner(auth.uid()) AND staff_can_delete(auth.uid()))
          OR has_role(auth.uid(),'admin'::app_role)
        );
    $f$, t);
  END LOOP;
END $$;

-- 6. Audit logs table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  owner_id uuid NOT NULL,
  table_name text NOT NULL,
  record_id uuid,
  action text NOT NULL,
  summary text,
  diff jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_owner_idx ON public.audit_logs(owner_id, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit owner read" ON public.audit_logs
  FOR SELECT TO public
  USING (owner_id = get_data_owner(auth.uid()) OR has_role(auth.uid(),'admin'::app_role));

CREATE POLICY "audit insert" ON public.audit_logs
  FOR INSERT TO public WITH CHECK (true);  -- triggers insert; controlled by trigger fn

-- 7. Generic audit trigger function
CREATE OR REPLACE FUNCTION public.audit_trigger_fn()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_record_id uuid;
  v_summary text;
  v_action text := TG_OP;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_owner := OLD.user_id;
    v_record_id := OLD.id;
  ELSE
    v_owner := NEW.user_id;
    v_record_id := NEW.id;
  END IF;

  -- Build short summary per table
  IF TG_TABLE_NAME = 'ledger_entries' THEN
    v_summary := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN OLD.label ELSE NEW.label END,
      ''
    );
  ELSIF TG_TABLE_NAME = 'applications' THEN
    v_summary := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN OLD.applicant_name ELSE NEW.applicant_name END,
      ''
    );
  ELSIF TG_TABLE_NAME = 'customers' THEN
    v_summary := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN OLD.name ELSE NEW.name END,
      ''
    );
  END IF;

  INSERT INTO public.audit_logs(actor_id, owner_id, table_name, record_id, action, summary, diff)
  VALUES (
    auth.uid(),
    v_owner,
    TG_TABLE_NAME,
    v_record_id,
    v_action,
    v_summary,
    CASE
      WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD)
      WHEN TG_OP = 'INSERT' THEN to_jsonb(NEW)
      ELSE jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW))
    END
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;

-- 8. Attach audit triggers to key tables
DROP TRIGGER IF EXISTS audit_ledger_entries ON public.ledger_entries;
CREATE TRIGGER audit_ledger_entries
  AFTER INSERT OR UPDATE OR DELETE ON public.ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_applications ON public.applications;
CREATE TRIGGER audit_applications
  AFTER INSERT OR UPDATE OR DELETE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_customers ON public.customers;
CREATE TRIGGER audit_customers
  AFTER INSERT OR UPDATE OR DELETE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_fn();

-- 9. updated_at trigger for udc_staff
DROP TRIGGER IF EXISTS udc_staff_updated_at ON public.udc_staff;
CREATE TRIGGER udc_staff_updated_at
  BEFORE UPDATE ON public.udc_staff
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 10. Helper RPC for owner to find a user by email/phone
CREATE OR REPLACE FUNCTION public.find_user_for_staff(p_query text)
RETURNS TABLE(user_id uuid, email text, full_name text, phone text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.user_id, p.email, p.full_name, p.phone
  FROM public.profiles p
  WHERE p.user_id <> auth.uid()
    AND (
      lower(p.email) = lower(p_query)
      OR p.phone = p_query
    )
  LIMIT 5
$$;