CREATE OR REPLACE FUNCTION public.admin_get_storage_usage()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limits jsonb;
  v_udyokta_mb int;
  v_shop_mb int;
  v_result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT value INTO v_limits FROM public.app_settings WHERE key='storage_limits';
  v_udyokta_mb := COALESCE((v_limits->>'udyokta_mb')::int, 100);
  v_shop_mb := COALESCE((v_limits->>'shop_mb')::int, 50);

  SELECT jsonb_agg(row_to_json(t) ORDER BY t.used_bytes DESC) INTO v_result FROM (
    SELECT
      p.user_id,
      p.email,
      p.full_name,
      p.phone,
      p.account_type,
      p.status::text AS status,
      COALESCE(u.used_bytes, 0) AS used_bytes,
      COALESCE(u.file_count, 0) AS file_count,
      CASE WHEN p.account_type = 'shop' THEN v_shop_mb ELSE v_udyokta_mb END AS limit_mb,
      (CASE WHEN p.account_type = 'shop' THEN v_shop_mb ELSE v_udyokta_mb END)::bigint * 1024 * 1024 AS limit_bytes,
      CASE
        WHEN COALESCE(u.used_bytes,0) >= (CASE WHEN p.account_type='shop' THEN v_shop_mb ELSE v_udyokta_mb END)::bigint*1024*1024
        THEN true ELSE false
      END AS over_quota,
      ROUND(
        100.0 * COALESCE(u.used_bytes,0)
        / GREATEST(1, (CASE WHEN p.account_type='shop' THEN v_shop_mb ELSE v_udyokta_mb END)::bigint*1024*1024)
      , 1) AS percent_used,
      u.updated_at
    FROM public.profiles p
    LEFT JOIN public.user_storage_usage u ON u.user_id = p.user_id
  ) t;

  RETURN COALESCE(v_result, '[]'::jsonb);
END $$;