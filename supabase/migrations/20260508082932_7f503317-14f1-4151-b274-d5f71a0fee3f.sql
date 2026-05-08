-- App-wide settings (admin-managed, public-readable)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "app_settings public read"
  ON public.app_settings FOR SELECT
  USING (true);

CREATE POLICY "app_settings admin insert"
  ON public.app_settings FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "app_settings admin update"
  ON public.app_settings FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "app_settings admin delete"
  ON public.app_settings FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Storage bucket for developer/site assets (public-readable, admin-only write)
INSERT INTO storage.buckets (id, name, public)
VALUES ('developer-assets', 'developer-assets', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "developer-assets public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'developer-assets');

CREATE POLICY "developer-assets admin insert"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'developer-assets' AND public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "developer-assets admin update"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'developer-assets' AND public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "developer-assets admin delete"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'developer-assets' AND public.has_role(auth.uid(), 'admin'::app_role));