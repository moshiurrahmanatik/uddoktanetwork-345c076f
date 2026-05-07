
CREATE TABLE public.vgf_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  fiscal_year text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed')),
  description text,
  ward_limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.vgf_beneficiaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.vgf_programs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  token_no integer NOT NULL,
  name text NOT NULL,
  parent_name text,
  village text,
  ward text NOT NULL,
  date_of_birth text,
  nid text,
  distributed boolean NOT NULL DEFAULT false,
  distributed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program_id, ward, token_no)
);

CREATE INDEX idx_vgf_ben_program ON public.vgf_beneficiaries(program_id);
CREATE INDEX idx_vgf_ben_ward ON public.vgf_beneficiaries(program_id, ward);

ALTER TABLE public.vgf_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vgf_beneficiaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vgf prog select" ON public.vgf_programs FOR SELECT
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "vgf prog insert" ON public.vgf_programs FOR INSERT
  WITH CHECK ((auth.uid() = user_id) AND is_approved(auth.uid()));
CREATE POLICY "vgf prog update" ON public.vgf_programs FOR UPDATE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "vgf prog delete" ON public.vgf_programs FOR DELETE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));

CREATE POLICY "vgf ben select" ON public.vgf_beneficiaries FOR SELECT
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "vgf ben insert" ON public.vgf_beneficiaries FOR INSERT
  WITH CHECK ((auth.uid() = user_id) AND is_approved(auth.uid()));
CREATE POLICY "vgf ben update" ON public.vgf_beneficiaries FOR UPDATE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));
CREATE POLICY "vgf ben delete" ON public.vgf_beneficiaries FOR DELETE
  USING (((auth.uid() = user_id) AND is_approved(auth.uid())) OR has_role(auth.uid(),'admin'));

CREATE TRIGGER vgf_programs_updated_at BEFORE UPDATE ON public.vgf_programs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER vgf_beneficiaries_updated_at BEFORE UPDATE ON public.vgf_beneficiaries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
