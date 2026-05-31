-- 1) Tighten storage INSERT policy for mobile-uploads bucket.
--    The mobile QR upload flow uses an unauthenticated client (anon),
--    so we cannot require auth.uid() = s.user_id. Instead we require the
--    session to still be in 'pending' status (set to 'uploaded' by the
--    submit_upload_session RPC after the first successful upload), which
--    limits abuse to a single upload per unguessable session UUID.
DROP POLICY IF EXISTS "mobile-uploads insert via session" ON storage.objects;

CREATE POLICY "mobile-uploads insert via session"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'mobile-uploads'
  AND EXISTS (
    SELECT 1
    FROM public.upload_sessions s
    WHERE (s.id)::text = (storage.foldername(objects.name))[1]
      AND s.expires_at > now()
      AND s.status = 'pending'
  )
);

-- 2) Remove upload_sessions from the realtime publication so session
--    tokens / file paths cannot leak via postgres_changes broadcasts.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'upload_sessions'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.upload_sessions';
  END IF;
END $$;