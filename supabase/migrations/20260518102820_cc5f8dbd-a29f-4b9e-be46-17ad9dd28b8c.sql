
-- Admin can read all objects across buckets
CREATE POLICY "admins can read all objects"
ON storage.objects FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete any object
CREATE POLICY "admins can delete all objects"
ON storage.objects FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Unified listing function
CREATE OR REPLACE FUNCTION public.admin_list_all_files(
  _bucket text DEFAULT NULL,
  _search text DEFAULT NULL,
  _limit int DEFAULT 200,
  _offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  v_items jsonb;
  v_total bigint;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT count(*) INTO v_total
  FROM storage.objects o
  WHERE (_bucket IS NULL OR o.bucket_id = _bucket)
    AND (_search IS NULL OR _search = '' OR o.name ILIKE '%'||_search||'%');

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_items FROM (
    SELECT
      o.id,
      o.bucket_id,
      o.name,
      o.owner,
      o.created_at,
      o.updated_at,
      COALESCE((o.metadata->>'size')::bigint, 0) AS size_bytes,
      o.metadata->>'mimetype' AS mime_type,
      p.email AS owner_email,
      p.full_name AS owner_name
    FROM storage.objects o
    LEFT JOIN public.profiles p ON p.user_id = o.owner
    WHERE (_bucket IS NULL OR o.bucket_id = _bucket)
      AND (_search IS NULL OR _search = '' OR o.name ILIKE '%'||_search||'%')
    ORDER BY o.created_at DESC
    LIMIT GREATEST(_limit, 1) OFFSET GREATEST(_offset, 0)
  ) t;

  RETURN jsonb_build_object('total', v_total, 'items', v_items);
END;
$$;

-- Bucket summary
CREATE OR REPLACE FUNCTION public.admin_bucket_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE v_result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.size_bytes DESC), '[]'::jsonb)
  INTO v_result FROM (
    SELECT bucket_id, count(*) AS file_count,
           COALESCE(SUM((metadata->>'size')::bigint), 0) AS size_bytes
    FROM storage.objects GROUP BY bucket_id
  ) t;
  RETURN v_result;
END;
$$;
