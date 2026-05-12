
-- 1. Storage usage tracking table
CREATE TABLE IF NOT EXISTS public.user_storage_usage (
  user_id uuid PRIMARY KEY,
  used_bytes bigint NOT NULL DEFAULT 0,
  file_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_storage_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "usu self read" ON public.user_storage_usage;
CREATE POLICY "usu self read" ON public.user_storage_usage
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'::app_role));

DROP POLICY IF EXISTS "usu admin all" ON public.user_storage_usage;
CREATE POLICY "usu admin all" ON public.user_storage_usage
  FOR ALL USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- 2. Default settings
INSERT INTO public.app_settings(key, value) VALUES
  ('storage_limits', '{"udyokta_mb": 100, "shop_mb": 50, "max_file_mb": 5}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.app_settings(key, value) VALUES
  ('row_limits', '{"ledger_entries": 5000, "applications": 2000, "birth_records": 10000, "voter_records": 20000, "customers": 3000, "tax_records": 10000, "vgf_beneficiaries": 5000, "shop_sales": 5000, "shop_products": 2000}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.app_settings(key, value) VALUES
  ('retention_months', '{"months": 24}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 3. Recalc storage for a user
CREATE OR REPLACE FUNCTION public.recalc_user_storage(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_storage_usage(user_id, used_bytes, file_count, updated_at)
  SELECT
    _user_id,
    COALESCE(SUM((metadata->>'size')::bigint), 0),
    COUNT(*),
    now()
  FROM storage.objects
  WHERE owner = _user_id
     OR (storage.foldername(name))[1] = _user_id::text
  ON CONFLICT (user_id) DO UPDATE
    SET used_bytes = EXCLUDED.used_bytes,
        file_count = EXCLUDED.file_count,
        updated_at = now();
END $$;

-- 4. Quota check
CREATE OR REPLACE FUNCTION public.check_storage_quota(_size_bytes bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_used bigint := 0;
  v_acc text;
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

  SELECT account_type INTO v_acc FROM public.profiles WHERE user_id = v_owner;
  v_limit_mb := CASE WHEN v_acc='shop' THEN COALESCE((v_limits->>'shop_mb')::int, 50)
                     ELSE COALESCE((v_limits->>'udyokta_mb')::int, 100) END;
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

-- 5. Get storage status
CREATE OR REPLACE FUNCTION public.get_storage_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_acc text;
  v_limits jsonb;
  v_limit_mb int;
  v_used bigint;
  v_files int;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok', false); END IF;
  v_owner := public.get_data_owner(v_uid);
  PERFORM public.recalc_user_storage(v_owner);
  SELECT value INTO v_limits FROM public.app_settings WHERE key='storage_limits';
  SELECT account_type INTO v_acc FROM public.profiles WHERE user_id = v_owner;
  v_limit_mb := CASE WHEN v_acc='shop' THEN COALESCE((v_limits->>'shop_mb')::int, 50)
                     ELSE COALESCE((v_limits->>'udyokta_mb')::int, 100) END;
  SELECT used_bytes, file_count INTO v_used, v_files FROM public.user_storage_usage WHERE user_id = v_owner;
  RETURN jsonb_build_object(
    'ok', true,
    'used_bytes', COALESCE(v_used,0),
    'file_count', COALESCE(v_files,0),
    'limit_mb', v_limit_mb,
    'limit_bytes', v_limit_mb::bigint * 1024 * 1024,
    'account_type', v_acc
  );
END $$;

-- 6. Year breakdown
CREATE OR REPLACE FUNCTION public.get_data_breakdown()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN RETURN '[]'::jsonb; END IF;
  v_owner := public.get_data_owner(v_uid);

  SELECT jsonb_agg(row_to_json(t)) INTO v_result FROM (
    SELECT EXTRACT(YEAR FROM created_at)::int AS year, 'ledger_entries' AS table_name, count(*) AS rows
    FROM public.ledger_entries WHERE user_id = v_owner GROUP BY 1
    UNION ALL
    SELECT EXTRACT(YEAR FROM created_at)::int, 'applications', count(*)
    FROM public.applications WHERE user_id = v_owner GROUP BY 1
    UNION ALL
    SELECT EXTRACT(YEAR FROM created_at)::int, 'customers', count(*)
    FROM public.customers WHERE user_id = v_owner GROUP BY 1
    UNION ALL
    SELECT EXTRACT(YEAR FROM created_at)::int, 'shop_sales', count(*)
    FROM public.shop_sales WHERE user_id = v_owner GROUP BY 1
    UNION ALL
    SELECT EXTRACT(YEAR FROM created_at)::int, 'tax_records', count(*)
    FROM public.tax_records WHERE user_id = v_owner GROUP BY 1
    UNION ALL
    SELECT EXTRACT(YEAR FROM created_at)::int, 'birth_records', count(*)
    FROM public.birth_records WHERE user_id = v_owner GROUP BY 1
    UNION ALL
    SELECT EXTRACT(YEAR FROM created_at)::int, 'voter_records', count(*)
    FROM public.voter_records WHERE user_id = v_owner GROUP BY 1
    ORDER BY 1 DESC, 2
  ) t;
  RETURN COALESCE(v_result, '[]'::jsonb);
END $$;

-- 7. Delete a year's data
CREATE OR REPLACE FUNCTION public.delete_year_data(_year int, _tables text[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_allowed text[] := ARRAY['ledger_entries','applications','customers','shop_sales','tax_records','birth_records','voter_records','vgf_beneficiaries','shop_expenses','nid_scans'];
  v_t text;
  v_total bigint := 0;
  v_n bigint;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
  v_owner := public.get_data_owner(v_uid);
  IF v_owner <> v_uid AND NOT public.staff_can_delete(v_uid) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  FOREACH v_t IN ARRAY COALESCE(_tables, v_allowed) LOOP
    IF NOT (v_t = ANY(v_allowed)) THEN CONTINUE; END IF;
    EXECUTE format('DELETE FROM public.%I WHERE user_id = $1 AND EXTRACT(YEAR FROM created_at) = $2', v_t)
      USING v_owner, _year;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_total := v_total + v_n;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'deleted', v_total, 'year', _year);
END $$;

-- 8. Row limit enforcement
CREATE OR REPLACE FUNCTION public.enforce_row_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit int;
  v_count bigint;
  v_owner uuid := NEW.user_id;
BEGIN
  IF v_owner IS NULL THEN RETURN NEW; END IF;
  IF public.has_role(v_owner, 'admin'::app_role) THEN RETURN NEW; END IF;

  SELECT (value->>TG_TABLE_NAME)::int INTO v_limit
  FROM public.app_settings WHERE key='row_limits';

  IF v_limit IS NULL OR v_limit <= 0 THEN RETURN NEW; END IF;

  EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = $1', TG_TABLE_NAME)
    INTO v_count USING v_owner;

  IF v_count >= v_limit THEN
    RAISE EXCEPTION '% এর সীমা (%) অতিক্রান্ত। পুরনো ডাটা মুছে নতুন যোগ করুন।', TG_TABLE_NAME, v_limit
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS row_limit_ledger ON public.ledger_entries;
CREATE TRIGGER row_limit_ledger BEFORE INSERT ON public.ledger_entries FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_apps ON public.applications;
CREATE TRIGGER row_limit_apps BEFORE INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_birth ON public.birth_records;
CREATE TRIGGER row_limit_birth BEFORE INSERT ON public.birth_records FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_voter ON public.voter_records;
CREATE TRIGGER row_limit_voter BEFORE INSERT ON public.voter_records FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_cust ON public.customers;
CREATE TRIGGER row_limit_cust BEFORE INSERT ON public.customers FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_tax ON public.tax_records;
CREATE TRIGGER row_limit_tax BEFORE INSERT ON public.tax_records FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_vgf ON public.vgf_beneficiaries;
CREATE TRIGGER row_limit_vgf BEFORE INSERT ON public.vgf_beneficiaries FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_sales ON public.shop_sales;
CREATE TRIGGER row_limit_sales BEFORE INSERT ON public.shop_sales FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();

DROP TRIGGER IF EXISTS row_limit_prod ON public.shop_products;
CREATE TRIGGER row_limit_prod BEFORE INSERT ON public.shop_products FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limit();
