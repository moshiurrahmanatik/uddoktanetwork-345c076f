CREATE OR REPLACE FUNCTION public.get_push_subs_for_target(
  _target text,
  _user_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, endpoint text, p256dh text, auth text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _target = 'user' THEN
    IF _user_id IS NULL THEN RAISE EXCEPTION 'user_id required'; END IF;
    RETURN QUERY
      SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth
      FROM public.push_subscriptions ps
      WHERE ps.user_id = _user_id;
  ELSE
    RETURN QUERY
      SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth
      FROM public.push_subscriptions ps
      JOIN public.profiles p ON p.user_id = ps.user_id
      WHERE
        CASE
          WHEN _target = 'all'      THEN TRUE
          WHEN _target = 'approved' THEN p.status = 'approved'
          WHEN _target = 'pending'  THEN p.status = 'pending'
          WHEN _target = 'udyokta'  THEN p.account_type = 'udyokta' AND p.status = 'approved'
          WHEN _target = 'shop'     THEN p.account_type = 'shop' AND p.status = 'approved'
          ELSE FALSE
        END;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_push_subs_for_target(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_push_subs_for_target(text, uuid) TO service_role;