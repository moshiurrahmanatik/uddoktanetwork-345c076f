
-- 1) Prevent non-admin users from modifying sensitive profile columns
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role and admins to change anything
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.storage_limit_mb IS DISTINCT FROM OLD.storage_limit_mb THEN
    RAISE EXCEPTION 'Not allowed to modify restricted profile fields';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 2) Restrict payment_config / zinipay_config to authenticated users
DROP POLICY IF EXISTS "app_settings read safe keys" ON public.app_settings;

CREATE POLICY "app_settings public safe keys"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (key IN ('branding','tutorial_videos','ads_config','developer_photo_url'));

CREATE POLICY "app_settings authenticated payment keys"
ON public.app_settings
FOR SELECT
TO authenticated
USING (key IN ('payment_config','zinipay_config'));
