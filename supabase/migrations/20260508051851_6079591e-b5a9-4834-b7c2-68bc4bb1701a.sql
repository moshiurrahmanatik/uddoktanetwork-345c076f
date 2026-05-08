
-- Admin overview: DB size, per-table counts, storage usage
CREATE OR REPLACE FUNCTION public.admin_get_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  tables_info jsonb;
  storage_info jsonb;
  db_size bigint;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT pg_database_size(current_database()) INTO db_size;

  SELECT jsonb_agg(jsonb_build_object(
    'table', table_name,
    'rows', row_count,
    'size_bytes', total_bytes
  ) ORDER BY total_bytes DESC)
  INTO tables_info
  FROM (
    SELECT
      c.relname AS table_name,
      c.reltuples::bigint AS row_count,
      pg_total_relation_size(c.oid) AS total_bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
  ) t;

  SELECT jsonb_agg(jsonb_build_object(
    'bucket', bucket_id,
    'objects', cnt,
    'size_bytes', total_size
  ))
  INTO storage_info
  FROM (
    SELECT bucket_id, count(*) AS cnt, COALESCE(sum((metadata->>'size')::bigint),0) AS total_size
    FROM storage.objects
    GROUP BY bucket_id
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

-- Per-user summary: row counts across owned tables + last sign-in
CREATE OR REPLACE FUNCTION public.admin_get_user_summary(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  last_sign_in timestamptz;
  email text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT u.last_sign_in_at, u.email INTO last_sign_in, email
  FROM auth.users u WHERE u.id = _user_id;

  result := jsonb_build_object(
    'user_id', _user_id,
    'email', email,
    'last_sign_in_at', last_sign_in,
    'counts', jsonb_build_object(
      'applications',     (SELECT count(*) FROM public.applications     WHERE user_id = _user_id),
      'birth_records',    (SELECT count(*) FROM public.birth_records    WHERE user_id = _user_id),
      'voter_records',    (SELECT count(*) FROM public.voter_records    WHERE user_id = _user_id),
      'customers',        (SELECT count(*) FROM public.customers        WHERE user_id = _user_id),
      'ledger_entries',   (SELECT count(*) FROM public.ledger_entries   WHERE user_id = _user_id),
      'nid_scans',        (SELECT count(*) FROM public.nid_scans        WHERE user_id = _user_id),
      'uploads',          (SELECT count(*) FROM public.uploads          WHERE user_id = _user_id),
      'vgf_programs',     (SELECT count(*) FROM public.vgf_programs     WHERE user_id = _user_id),
      'vgf_beneficiaries',(SELECT count(*) FROM public.vgf_beneficiaries WHERE user_id = _user_id)
    )
  );
  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_overview() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_summary(uuid) TO authenticated;
