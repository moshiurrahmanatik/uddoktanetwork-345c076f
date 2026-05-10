CREATE TABLE public.custom_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  category text,
  description text,
  extra_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_lists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "custom_lists select" ON public.custom_lists FOR SELECT
USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "custom_lists insert" ON public.custom_lists FOR INSERT
WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "custom_lists update" ON public.custom_lists FOR UPDATE
USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "custom_lists delete" ON public.custom_lists FOR DELETE
USING ((((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role)));

CREATE TRIGGER trg_custom_lists_updated
BEFORE UPDATE ON public.custom_lists
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.custom_list_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.custom_lists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  serial_no integer,
  name text NOT NULL,
  parent_name text,
  date_of_birth text,
  nid text,
  mobile text,
  address text,
  ward text,
  photo_url text,
  source text,
  extra jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_clm_list ON public.custom_list_members(list_id);
CREATE INDEX idx_clm_user ON public.custom_list_members(user_id);

ALTER TABLE public.custom_list_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clm select" ON public.custom_list_members FOR SELECT
USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "clm insert" ON public.custom_list_members FOR INSERT
WITH CHECK ((user_id = get_data_owner(auth.uid())) AND is_approved(get_data_owner(auth.uid())));
CREATE POLICY "clm update" ON public.custom_list_members FOR UPDATE
USING ((user_id = get_data_owner(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "clm delete" ON public.custom_list_members FOR DELETE
USING ((((user_id = get_data_owner(auth.uid())) AND staff_can_delete(auth.uid())) OR has_role(auth.uid(), 'admin'::app_role)));

CREATE TRIGGER trg_clm_updated
BEFORE UPDATE ON public.custom_list_members
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();