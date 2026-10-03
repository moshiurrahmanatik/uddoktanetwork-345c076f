INSERT INTO public.app_settings (key, value) VALUES ('cron_token', jsonb_build_object('token', gen_random_uuid()::text)) ON CONFLICT (key) DO NOTHING;

SELECT cron.schedule(
  'daily-print-templates',
  '0 3 * * *',
  $$
  SELECT net.http_post(
    url := 'https://uddoktanetwork.com/api/public/daily-templates',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT value->>'token' FROM public.app_settings WHERE key = 'cron_token')
    ),
    body := '{}'::jsonb
  );
  $$
);