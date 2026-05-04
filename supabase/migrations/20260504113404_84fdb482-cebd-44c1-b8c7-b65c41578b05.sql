-- Uploads tracking
CREATE TABLE public.uploads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('birth','voter')),
  file_name TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  area TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_uploads_user ON public.uploads(user_id, kind, uploaded_at DESC);

-- Birth records
CREATE TABLE public.birth_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  upload_id UUID NOT NULL REFERENCES public.uploads(id) ON DELETE CASCADE,
  serial INTEGER,
  brn TEXT,
  name TEXT,
  father_name TEXT,
  mother_name TEXT,
  gender TEXT,
  date_of_birth TEXT,
  registration_date TEXT,
  certificate_date TEXT,
  ward TEXT,
  address TEXT,
  source_file TEXT,
  sheet_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_birth_user ON public.birth_records(user_id);
CREATE INDEX idx_birth_upload ON public.birth_records(upload_id);
CREATE INDEX idx_birth_search ON public.birth_records USING gin (
  to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(father_name,'') || ' ' || coalesce(mother_name,'') || ' ' || coalesce(brn,''))
);

-- Voter records
CREATE TABLE public.voter_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  upload_id UUID NOT NULL REFERENCES public.uploads(id) ON DELETE CASCADE,
  serial TEXT,
  nid TEXT,
  name TEXT,
  father_name TEXT,
  mother_name TEXT,
  occupation TEXT,
  date_of_birth TEXT,
  address TEXT,
  area TEXT,
  source_file TEXT,
  page_number INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_voter_user ON public.voter_records(user_id);
CREATE INDEX idx_voter_upload ON public.voter_records(upload_id);
CREATE INDEX idx_voter_search ON public.voter_records USING gin (
  to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(father_name,'') || ' ' || coalesce(mother_name,'') || ' ' || coalesce(nid,''))
);

-- Enable RLS
ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.birth_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voter_records ENABLE ROW LEVEL SECURITY;

-- RLS: uploads
CREATE POLICY "own uploads select" ON public.uploads FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own uploads insert" ON public.uploads FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own uploads update" ON public.uploads FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own uploads delete" ON public.uploads FOR DELETE USING (auth.uid() = user_id);

-- RLS: birth_records
CREATE POLICY "own birth select" ON public.birth_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own birth insert" ON public.birth_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own birth update" ON public.birth_records FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own birth delete" ON public.birth_records FOR DELETE USING (auth.uid() = user_id);

-- RLS: voter_records
CREATE POLICY "own voter select" ON public.voter_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own voter insert" ON public.voter_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own voter update" ON public.voter_records FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own voter delete" ON public.voter_records FOR DELETE USING (auth.uid() = user_id);