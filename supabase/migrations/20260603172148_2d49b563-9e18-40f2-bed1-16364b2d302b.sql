-- Fix 1: Remove storage_upgrade_requests from realtime publication to prevent
-- cross-user broadcast of postgres_changes events (no realtime.messages RLS exists).
ALTER PUBLICATION supabase_realtime DROP TABLE public.storage_upgrade_requests;

-- Fix 2: Replace the overly-broad authenticated read on app_settings with a
-- key allowlist that mirrors the anon policy (plus payment_config which the
-- recharge page needs).
DROP POLICY IF EXISTS "app_settings authenticated read" ON public.app_settings;
DROP POLICY IF EXISTS "app_settings public read safe keys" ON public.app_settings;

CREATE POLICY "app_settings read safe keys"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (key = ANY (ARRAY[
  'branding',
  'tutorial_videos',
  'ads_config',
  'developer_photo_url',
  'payment_config'
]));
