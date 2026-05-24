
-- 1. audit_logs INSERT restriction
DROP POLICY IF EXISTS "audit insert" ON public.audit_logs;
CREATE POLICY "audit insert" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    AND owner_id = public.get_data_owner(auth.uid())
  );

-- 2. notifications INSERT restriction (only self; admin RPCs use SECURITY DEFINER)
DROP POLICY IF EXISTS "system inserts notifications" ON public.notifications;
CREATE POLICY "users insert own notifications" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- 3. app_settings — restrict SELECT
DROP POLICY IF EXISTS "app_settings public read" ON public.app_settings;
CREATE POLICY "app_settings public read safe keys" ON public.app_settings
  FOR SELECT TO anon, authenticated
  USING (key IN ('branding','tutorial_videos','ads_config','developer_photo_url'));
CREATE POLICY "app_settings authenticated read" ON public.app_settings
  FOR SELECT TO authenticated
  USING (true);

-- 4. upload_sessions — drop anon policies
DROP POLICY IF EXISTS "upload_sessions public read by id" ON public.upload_sessions;
DROP POLICY IF EXISTS "upload_sessions public update by id" ON public.upload_sessions;

-- RPCs for the mobile upload flow (anon-callable, but only for a specific session id)
CREATE OR REPLACE FUNCTION public.get_upload_session(p_id uuid)
RETURNS TABLE (id uuid, purpose text, status text, expires_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, s.purpose, s.status, s.expires_at
  FROM public.upload_sessions s
  WHERE s.id = p_id AND s.expires_at > now()
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_upload_session(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_upload_session(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_upload_session(p_id uuid, p_file_path text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  UPDATE public.upload_sessions
  SET status = 'uploaded', file_path = p_file_path, file_url = NULL
  WHERE id = p_id
    AND expires_at > now()
    AND status IN ('pending','uploaded');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_upload_session(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_upload_session(uuid, text) TO anon, authenticated;

-- 5. mobile-uploads bucket — make private, scope SELECT to session owner
UPDATE storage.buckets SET public = false WHERE id = 'mobile-uploads';

DROP POLICY IF EXISTS "mobile-uploads public read" ON storage.objects;
CREATE POLICY "mobile-uploads owner read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'mobile-uploads'
    AND EXISTS (
      SELECT 1 FROM public.upload_sessions s
      WHERE s.id::text = (storage.foldername(objects.name))[1]
        AND s.user_id = auth.uid()
    )
  );

-- 6. Function search_path
CREATE OR REPLACE FUNCTION public.gen_referral_code()
RETURNS text
LANGUAGE sql
SET search_path = public
AS $$
  SELECT upper(substring(md5(random()::text || clock_timestamp()::text), 1, 8));
$$;
