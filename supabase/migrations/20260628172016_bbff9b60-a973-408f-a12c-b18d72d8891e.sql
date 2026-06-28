
CREATE OR REPLACE FUNCTION public.is_active_upload_session(p_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.upload_sessions s
    WHERE s.id = p_id AND s.expires_at > now() AND s.status = 'pending'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_active_upload_session(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "mobile-uploads insert via session" ON storage.objects;
DROP POLICY IF EXISTS "mobile-uploads update via session" ON storage.objects;

CREATE POLICY "mobile-uploads insert via session"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'mobile-uploads'
  AND public.is_active_upload_session(((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "mobile-uploads update via session"
ON storage.objects FOR UPDATE TO anon, authenticated
USING (
  bucket_id = 'mobile-uploads'
  AND public.is_active_upload_session(((storage.foldername(name))[1])::uuid)
)
WITH CHECK (
  bucket_id = 'mobile-uploads'
  AND public.is_active_upload_session(((storage.foldername(name))[1])::uuid)
);
