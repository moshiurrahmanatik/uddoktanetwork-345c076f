
CREATE OR REPLACE FUNCTION public.admin_broadcast_notification(
  _title text,
  _body text DEFAULT NULL,
  _type text DEFAULT 'info',
  _link text DEFAULT NULL,
  _target text DEFAULT 'all',
  _user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _title IS NULL OR length(trim(_title)) = 0 THEN
    RAISE EXCEPTION 'title required';
  END IF;

  IF _target = 'user' THEN
    IF _user_id IS NULL THEN RAISE EXCEPTION 'user_id required'; END IF;
    INSERT INTO public.notifications (user_id, title, body, type, link)
      VALUES (_user_id, _title, _body, COALESCE(_type,'info'), _link);
    v_count := 1;
  ELSE
    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT p.user_id, _title, _body, COALESCE(_type,'info'), _link
    FROM public.profiles p
    WHERE
      CASE
        WHEN _target = 'all'      THEN TRUE
        WHEN _target = 'approved' THEN p.status = 'approved'
        WHEN _target = 'pending'  THEN p.status = 'pending'
        WHEN _target = 'udyokta'  THEN p.account_type = 'udyokta' AND p.status = 'approved'
        WHEN _target = 'shop'     THEN p.account_type = 'shop' AND p.status = 'approved'
        ELSE FALSE
      END;
    GET DIAGNOSTICS v_count = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object('ok', true, 'sent', v_count);
END;
$$;
