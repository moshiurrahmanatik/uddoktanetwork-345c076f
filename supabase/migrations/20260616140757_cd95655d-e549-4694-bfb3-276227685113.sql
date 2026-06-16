
CREATE TABLE IF NOT EXISTS public.storage_cleanup_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  path text NOT NULL,
  source_table text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  error text,
  UNIQUE (bucket, path)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.storage_cleanup_queue TO authenticated;
GRANT ALL ON public.storage_cleanup_queue TO service_role;

ALTER TABLE public.storage_cleanup_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage storage cleanup queue"
ON public.storage_cleanup_queue
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Helper: enqueue a path (no-op if null/blank or already enqueued and unprocessed)
CREATE OR REPLACE FUNCTION public.enqueue_storage_cleanup(_bucket text, _path text, _source text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _path IS NULL OR length(trim(_path)) = 0 THEN RETURN; END IF;
  INSERT INTO public.storage_cleanup_queue (bucket, path, source_table)
    VALUES (_bucket, _path, _source)
    ON CONFLICT (bucket, path) DO UPDATE SET processed_at = NULL, error = NULL;
END $$;

-- Per-table trigger functions
CREATE OR REPLACE FUNCTION public.trg_enqueue_recharge_screenshot()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.enqueue_storage_cleanup('payment-proofs', OLD.screenshot_url, 'recharge_requests'); RETURN OLD; END $$;

CREATE OR REPLACE FUNCTION public.trg_enqueue_profile_screenshot()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.enqueue_storage_cleanup('payment-proofs', OLD.payment_screenshot_url, 'profiles'); RETURN OLD; END $$;

CREATE OR REPLACE FUNCTION public.trg_enqueue_upload_session_file()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.enqueue_storage_cleanup('mobile-uploads', OLD.file_path, 'upload_sessions'); RETURN OLD; END $$;

DROP TRIGGER IF EXISTS after_delete_cleanup_storage ON public.recharge_requests;
CREATE TRIGGER after_delete_cleanup_storage
AFTER DELETE ON public.recharge_requests
FOR EACH ROW EXECUTE FUNCTION public.trg_enqueue_recharge_screenshot();

DROP TRIGGER IF EXISTS after_delete_cleanup_storage ON public.profiles;
CREATE TRIGGER after_delete_cleanup_storage
AFTER DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.trg_enqueue_profile_screenshot();

DROP TRIGGER IF EXISTS after_delete_cleanup_storage ON public.upload_sessions;
CREATE TRIGGER after_delete_cleanup_storage
AFTER DELETE ON public.upload_sessions
FOR EACH ROW EXECUTE FUNCTION public.trg_enqueue_upload_session_file();

-- Seed: enqueue existing orphan files

-- payment-proofs orphans
INSERT INTO public.storage_cleanup_queue (bucket, path, source_table)
SELECT 'payment-proofs', o.name, 'orphan-seed'
FROM storage.objects o
WHERE o.bucket_id = 'payment-proofs'
  AND NOT EXISTS (SELECT 1 FROM public.recharge_requests r WHERE r.screenshot_url = o.name)
  AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.payment_screenshot_url = o.name)
ON CONFLICT (bucket, path) DO NOTHING;

-- mobile-uploads orphans
INSERT INTO public.storage_cleanup_queue (bucket, path, source_table)
SELECT 'mobile-uploads', o.name, 'orphan-seed'
FROM storage.objects o
WHERE o.bucket_id = 'mobile-uploads'
  AND NOT EXISTS (SELECT 1 FROM public.upload_sessions s WHERE s.file_path = o.name)
ON CONFLICT (bucket, path) DO NOTHING;
