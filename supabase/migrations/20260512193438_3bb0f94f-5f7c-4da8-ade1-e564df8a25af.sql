
-- 1. Per-user quota override
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS storage_limit_mb integer;

-- 2. Upgrade requests table
CREATE TABLE IF NOT EXISTS public.storage_upgrade_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  current_used_bytes bigint NOT NULL DEFAULT 0,
  current_limit_mb integer NOT NULL DEFAULT 0,
  requested_mb integer NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  approved_mb integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.storage_upgrade_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sur self read" ON public.storage_upgrade_requests;
CREATE POLICY "sur self read" ON public.storage_upgrade_requests
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "sur self insert" ON public.storage_upgrade_requests;
CREATE POLICY "sur self insert" ON public.storage_upgrade_requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "sur admin update" ON public.storage_upgrade_requests;
CREATE POLICY "sur admin update" ON public.storage_upgrade_requests
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "sur admin delete" ON public.storage_upgrade_requests;
CREATE POLICY "sur admin delete" ON public.storage_upgrade_requests
  FOR DELETE USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_sur_updated_at BEFORE UPDATE ON public.storage_upgrade_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Notification trigger on status change
CREATE OR REPLACE FUNCTION public.trg_storage_upgrade_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_user(NEW.user_id,
      'স্টোরেজ আপগ্রেড অনুরোধ পাঠানো হয়েছে',
      'অনুরোধকৃত: ' || NEW.requested_mb || ' MB। সুপার এডমিন রিভিউ করবেন।',
      'info', '/storage-upgrade');
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'approved' THEN
      PERFORM public.notify_user(NEW.user_id,
        'স্টোরেজ আপগ্রেড অনুমোদিত ✅',
        'নতুন সীমা: ' || COALESCE(NEW.approved_mb, NEW.requested_mb) || ' MB।',
        'success', '/storage-upgrade');
    ELSIF NEW.status = 'rejected' THEN
      PERFORM public.notify_user(NEW.user_id,
        'স্টোরেজ আপগ্রেড প্রত্যাখ্যাত ❌',
        COALESCE(NEW.admin_notes, 'অনুরোধটি প্রত্যাখ্যাত হয়েছে।'),
        'error', '/storage-upgrade');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sur_notify
AFTER INSERT OR UPDATE ON public.storage_upgrade_requests
FOR EACH ROW EXECUTE FUNCTION public.trg_storage_upgrade_notify();

-- 4. Update storage status / quota check to honor per-user override
CREATE OR REPLACE FUNCTION public.get_storage_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_acc text;
  v_override int;
  v_limits jsonb;
  v_limit_mb int;
  v_used bigint;
  v_files int;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok', false); END IF;
  v_owner := public.get_data_owner(v_uid);
  PERFORM public.recalc_user_storage(v_owner);
  SELECT value INTO v_limits FROM public.app_settings WHERE key='storage_limits';
  SELECT account_type, storage_limit_mb INTO v_acc, v_override FROM public.profiles WHERE user_id = v_owner;
  v_limit_mb := COALESCE(v_override,
                  CASE WHEN v_acc='shop' THEN COALESCE((v_limits->>'shop_mb')::int, 50)
                       ELSE COALESCE((v_limits->>'udyokta_mb')::int, 100) END);
  SELECT used_bytes, file_count INTO v_used, v_files FROM public.user_storage_usage WHERE user_id = v_owner;
  RETURN jsonb_build_object(
    'ok', true,
    'used_bytes', COALESCE(v_used,0),
    'file_count', COALESCE(v_files,0),
    'limit_mb', v_limit_mb,
    'limit_bytes', v_limit_mb::bigint * 1024 * 1024,
    'account_type', v_acc,
    'overridden', v_override IS NOT NULL
  );
END $$;

CREATE OR REPLACE FUNCTION public.check_storage_quota(_size_bytes bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_used bigint := 0;
  v_acc text;
  v_override int;
  v_limits jsonb;
  v_limit_mb int;
  v_max_mb int;
  v_limit_bytes bigint;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'auth'); END IF;
  IF public.has_role(v_uid,'admin'::app_role) THEN
    RETURN jsonb_build_object('ok', true, 'admin', true);
  END IF;
  v_owner := public.get_data_owner(v_uid);
  SELECT value INTO v_limits FROM public.app_settings WHERE key='storage_limits';
  v_max_mb := COALESCE((v_limits->>'max_file_mb')::int, 5);
  IF _size_bytes > v_max_mb::bigint * 1024 * 1024 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'file_too_large', 'max_mb', v_max_mb);
  END IF;
  SELECT account_type, storage_limit_mb INTO v_acc, v_override FROM public.profiles WHERE user_id = v_owner;
  v_limit_mb := COALESCE(v_override,
                  CASE WHEN v_acc='shop' THEN COALESCE((v_limits->>'shop_mb')::int, 50)
                       ELSE COALESCE((v_limits->>'udyokta_mb')::int, 100) END);
  v_limit_bytes := v_limit_mb::bigint * 1024 * 1024;
  PERFORM public.recalc_user_storage(v_owner);
  SELECT used_bytes INTO v_used FROM public.user_storage_usage WHERE user_id = v_owner;
  v_used := COALESCE(v_used, 0);
  IF v_used + _size_bytes > v_limit_bytes THEN
    RETURN jsonb_build_object('ok', false, 'error', 'quota_exceeded',
      'used_bytes', v_used, 'limit_bytes', v_limit_bytes, 'limit_mb', v_limit_mb);
  END IF;
  RETURN jsonb_build_object('ok', true, 'used_bytes', v_used, 'limit_bytes', v_limit_bytes, 'limit_mb', v_limit_mb);
END $$;

-- 5. Admin actions
CREATE OR REPLACE FUNCTION public.approve_storage_upgrade(_request_id uuid, _approved_mb integer DEFAULT NULL, _notes text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_req record;
  v_final_mb int;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO v_req FROM public.storage_upgrade_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'already %', v_req.status; END IF;
  v_final_mb := COALESCE(_approved_mb, v_req.requested_mb);
  UPDATE public.profiles SET storage_limit_mb = v_final_mb WHERE user_id = v_req.user_id;
  UPDATE public.storage_upgrade_requests
    SET status='approved', approved_mb=v_final_mb, admin_notes=_notes,
        reviewed_by=auth.uid(), reviewed_at=now()
    WHERE id = _request_id;
  RETURN jsonb_build_object('ok', true, 'approved_mb', v_final_mb);
END $$;

CREATE OR REPLACE FUNCTION public.reject_storage_upgrade(_request_id uuid, _notes text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.storage_upgrade_requests
    SET status='rejected', admin_notes=_notes, reviewed_by=auth.uid(), reviewed_at=now()
    WHERE id = _request_id AND status='pending';
  RETURN jsonb_build_object('ok', true);
END $$;
