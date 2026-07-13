DROP POLICY IF EXISTS "app_settings read safe keys" ON public.app_settings;
CREATE POLICY "app_settings read safe keys" ON public.app_settings
FOR SELECT USING (
  key = ANY (ARRAY['branding','tutorial_videos','ads_config','developer_photo_url','payment_config','zinipay_config'])
);