CREATE TABLE public.photo_edits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  image_url text NOT NULL,
  storage_path text NOT NULL,
  label text,
  size_label text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.photo_edits TO authenticated;
GRANT ALL ON public.photo_edits TO service_role;
ALTER TABLE public.photo_edits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own photo edits" ON public.photo_edits FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own photo edits" ON public.photo_edits FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own photo edits" ON public.photo_edits FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX photo_edits_user_created_idx ON public.photo_edits (user_id, created_at DESC);