
CREATE OR REPLACE FUNCTION public.get_admin_push_subs()
RETURNS TABLE(id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth
  FROM public.push_subscriptions ps
  JOIN public.user_roles ur ON ur.user_id = ps.user_id
  WHERE ur.role = 'admin'::app_role;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_push_subs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_push_subs() TO service_role;
