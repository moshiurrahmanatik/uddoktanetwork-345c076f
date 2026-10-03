CREATE TABLE public.print_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'অন্যান্য',
  image_url text NOT NULL,
  storage_path text,
  price integer NOT NULL DEFAULT 0,
  downloads integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.print_templates TO anon, authenticated;
GRANT ALL ON public.print_templates TO service_role;
ALTER TABLE public.print_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view templates" ON public.print_templates FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins can insert templates" ON public.print_templates FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update templates" ON public.print_templates FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete templates" ON public.print_templates FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Public read print templates" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'print-templates');
CREATE POLICY "Admins upload print templates" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'print-templates' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete print templates" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'print-templates' AND public.has_role(auth.uid(), 'admin'));