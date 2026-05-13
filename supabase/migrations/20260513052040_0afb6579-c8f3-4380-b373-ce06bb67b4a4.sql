CREATE OR REPLACE FUNCTION public.get_feedback_status(p_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', f.id,
    'subject', f.subject,
    'category', f.category,
    'status', f.status,
    'admin_notes', f.admin_notes,
    'created_at', f.created_at,
    'updated_at', f.updated_at
  )
  FROM public.feedback f
  WHERE f.id = p_id
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.get_feedback_status(uuid) TO anon, authenticated;