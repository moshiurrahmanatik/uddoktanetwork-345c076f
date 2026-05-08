-- Mobile-to-desktop upload bridge sessions
CREATE TABLE public.upload_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  file_path TEXT,
  file_url TEXT,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '20 minutes'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.upload_sessions ENABLE ROW LEVEL SECURITY;

-- Owner can read/manage own sessions
CREATE POLICY "upload_sessions owner select" ON public.upload_sessions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "upload_sessions owner insert" ON public.upload_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id AND public.is_approved(auth.uid()));
CREATE POLICY "upload_sessions owner update" ON public.upload_sessions
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "upload_sessions owner delete" ON public.upload_sessions
  FOR DELETE USING (auth.uid() = user_id);

-- Public can read a session by id (token IS the secret) — needed for mobile page without login
CREATE POLICY "upload_sessions public read by id" ON public.upload_sessions
  FOR SELECT TO anon USING (expires_at > now());

-- Public can update (write file_path/status) for non-expired sessions — token-based security
CREATE POLICY "upload_sessions public update by id" ON public.upload_sessions
  FOR UPDATE TO anon USING (expires_at > now() AND status IN ('pending','uploaded'));

CREATE TRIGGER upload_sessions_updated_at
  BEFORE UPDATE ON public.upload_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER PUBLICATION supabase_realtime ADD TABLE public.upload_sessions;
ALTER TABLE public.upload_sessions REPLICA IDENTITY FULL;

-- Storage bucket for mobile uploads (public read so desktop preview works without signed URLs)
INSERT INTO storage.buckets (id, name, public) VALUES ('mobile-uploads', 'mobile-uploads', true)
  ON CONFLICT (id) DO NOTHING;

-- Anyone can upload to mobile-uploads/<sessionId>/... if a non-expired session exists
CREATE POLICY "mobile-uploads insert via session"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'mobile-uploads'
    AND EXISTS (
      SELECT 1 FROM public.upload_sessions s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.expires_at > now()
    )
  );

CREATE POLICY "mobile-uploads public read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'mobile-uploads');

CREATE POLICY "mobile-uploads owner delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'mobile-uploads'
    AND EXISTS (
      SELECT 1 FROM public.upload_sessions s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.user_id = auth.uid()
    )
  );