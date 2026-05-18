
-- Scheduled notifications table for admin to plan campaigns
CREATE TABLE IF NOT EXISTS public.scheduled_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text,
  type text NOT NULL DEFAULT 'info',
  link text,
  target text NOT NULL DEFAULT 'all',
  target_user_id uuid,
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  sent_at timestamptz,
  sent_count int,
  error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sched_notif_due
  ON public.scheduled_notifications (status, scheduled_at);

ALTER TABLE public.scheduled_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sched_notif admin all"
  ON public.scheduled_notifications
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_sched_notif_updated
  BEFORE UPDATE ON public.scheduled_notifications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Schedule API used by admin UI
CREATE OR REPLACE FUNCTION public.admin_schedule_notification(
  _title text,
  _scheduled_at timestamptz,
  _body text DEFAULT NULL,
  _type text DEFAULT 'info',
  _link text DEFAULT NULL,
  _target text DEFAULT 'all',
  _user_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _title IS NULL OR length(trim(_title)) = 0 THEN
    RAISE EXCEPTION 'title required';
  END IF;
  IF _scheduled_at IS NULL THEN
    RAISE EXCEPTION 'scheduled_at required';
  END IF;

  INSERT INTO public.scheduled_notifications
    (title, body, type, link, target, target_user_id, scheduled_at, created_by)
  VALUES
    (trim(_title), _body, COALESCE(_type,'info'), _link,
     COALESCE(_target,'all'), _user_id, _scheduled_at, auth.uid())
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;

-- Cancel a scheduled notification
CREATE OR REPLACE FUNCTION public.admin_cancel_scheduled_notification(_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.scheduled_notifications
     SET status = 'cancelled', updated_at = now()
   WHERE id = _id AND status = 'pending';
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Worker: dispatch all due scheduled notifications
CREATE OR REPLACE FUNCTION public.process_scheduled_notifications()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r record;
  v_count int := 0;
  v_processed int := 0;
BEGIN
  FOR r IN
    SELECT * FROM public.scheduled_notifications
     WHERE status = 'pending' AND scheduled_at <= now()
     ORDER BY scheduled_at ASC
     LIMIT 50
     FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      IF r.target = 'user' THEN
        IF r.target_user_id IS NULL THEN
          RAISE EXCEPTION 'user_id missing';
        END IF;
        INSERT INTO public.notifications (user_id, title, body, type, link)
          VALUES (r.target_user_id, r.title, r.body, COALESCE(r.type,'info'), r.link);
        v_count := 1;
      ELSE
        INSERT INTO public.notifications (user_id, title, body, type, link)
        SELECT p.user_id, r.title, r.body, COALESCE(r.type,'info'), r.link
        FROM public.profiles p
        WHERE CASE
          WHEN r.target = 'all'      THEN TRUE
          WHEN r.target = 'approved' THEN p.status = 'approved'
          WHEN r.target = 'pending'  THEN p.status = 'pending'
          WHEN r.target = 'udyokta'  THEN p.account_type = 'udyokta' AND p.status = 'approved'
          WHEN r.target = 'shop'     THEN p.account_type = 'shop' AND p.status = 'approved'
          ELSE FALSE
        END;
        GET DIAGNOSTICS v_count = ROW_COUNT;
      END IF;

      UPDATE public.scheduled_notifications
         SET status='sent', sent_at=now(), sent_count=v_count, updated_at=now()
       WHERE id = r.id;
      v_processed := v_processed + 1;
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.scheduled_notifications
         SET status='failed', error=SQLERRM, updated_at=now()
       WHERE id = r.id;
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'processed', v_processed);
END;
$$;

-- Run the worker every minute
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  PERFORM cron.unschedule('process-scheduled-notifications');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'process-scheduled-notifications',
  '* * * * *',
  $$SELECT public.process_scheduled_notifications();$$
);
