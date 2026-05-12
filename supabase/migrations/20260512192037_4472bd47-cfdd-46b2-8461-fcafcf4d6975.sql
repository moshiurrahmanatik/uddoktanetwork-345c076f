
-- Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  type TEXT NOT NULL DEFAULT 'info',
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "users delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "system inserts notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (true);

-- Helper function (security definer) to insert from triggers/admin
CREATE OR REPLACE FUNCTION public.notify_user(
  _user_id UUID, _title TEXT, _body TEXT DEFAULT NULL,
  _type TEXT DEFAULT 'info', _link TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _id UUID;
BEGIN
  INSERT INTO public.notifications (user_id, title, body, type, link)
  VALUES (_user_id, _title, _body, _type, _link)
  RETURNING id INTO _id;
  RETURN _id;
END;
$$;

-- Trigger: recharge status change -> notify user
CREATE OR REPLACE FUNCTION public.trg_recharge_notify()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_user(NEW.user_id,
      'রিচার্জ আবেদন গ্রহণ',
      '৳ ' || NEW.amount || ' টাকার আবেদন রিভিউতে পাঠানো হয়েছে।',
      'info', '/recharge');
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'approved' THEN
      PERFORM public.notify_user(NEW.user_id,
        'রিচার্জ অনুমোদিত ✅',
        '৳ ' || NEW.amount || ' টাকা ব্যালেন্সে যোগ হয়েছে।',
        'success', '/recharge');
    ELSIF NEW.status = 'rejected' THEN
      PERFORM public.notify_user(NEW.user_id,
        'রিচার্জ প্রত্যাখ্যাত ❌',
        COALESCE(NEW.admin_notes, '৳ ' || NEW.amount || ' টাকার আবেদন প্রত্যাখ্যাত হয়েছে।'),
        'error', '/recharge');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS recharge_notify ON public.recharge_requests;
CREATE TRIGGER recharge_notify
  AFTER INSERT OR UPDATE ON public.recharge_requests
  FOR EACH ROW EXECUTE FUNCTION public.trg_recharge_notify();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
