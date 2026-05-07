
CREATE TABLE public.nid_scans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT,
  parent_name TEXT,
  date_of_birth TEXT,
  nid TEXT,
  address TEXT,
  raw JSONB,
  source TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.nid_scans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nid_scans select" ON public.nid_scans FOR SELECT
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "nid_scans insert" ON public.nid_scans FOR INSERT
  WITH CHECK (auth.uid() = user_id AND is_approved(auth.uid()));

CREATE POLICY "nid_scans update" ON public.nid_scans FOR UPDATE
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "nid_scans delete" ON public.nid_scans FOR DELETE
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_nid_scans_user ON public.nid_scans(user_id, created_at DESC);
