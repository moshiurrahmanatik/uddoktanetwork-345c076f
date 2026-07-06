
-- Admin-only get/set for admin_alerts config (keeps tokens away from other users)
CREATE OR REPLACE FUNCTION public.get_admin_alerts_config()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN COALESCE(
    (SELECT value FROM public.app_settings WHERE key = 'admin_alerts'),
    '{}'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_admin_alerts_config(_config jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
    VALUES ('admin_alerts', _config, now(), auth.uid())
    ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value,
          updated_at = now(),
          updated_by = auth.uid();
  RETURN _config;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_alerts_config() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_admin_alerts_config(jsonb) TO authenticated;
