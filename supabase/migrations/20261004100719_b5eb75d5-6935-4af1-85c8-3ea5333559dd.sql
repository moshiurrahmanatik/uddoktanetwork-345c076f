CREATE TABLE public.my_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL,
  title text NOT NULL,
  storage_path text,
  bucket text NOT NULL DEFAULT 'my-files',
  html text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.my_files TO authenticated;
GRANT ALL ON public.my_files TO service_role;
ALTER TABLE public.my_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own files select" ON public.my_files FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own files insert" ON public.my_files FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own files delete" ON public.my_files FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX my_files_user_idx ON public.my_files(user_id, created_at DESC);

CREATE POLICY "my-files own read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'my-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "my-files own write" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'my-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "my-files own delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'my-files' AND (storage.foldername(name))[1] = auth.uid()::text);