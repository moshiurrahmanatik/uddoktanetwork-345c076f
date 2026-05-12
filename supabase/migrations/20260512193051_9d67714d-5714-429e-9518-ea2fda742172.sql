
-- Trigger function for referral notifications
CREATE OR REPLACE FUNCTION public.trg_referral_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_referee_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT COALESCE(full_name, phone, email, 'একজন নতুন ব্যবহারকারী')
      INTO v_referee_name FROM public.profiles WHERE user_id = NEW.referee_id;
    PERFORM public.notify_user(
      NEW.referrer_id,
      'নতুন রেফারেল 🎉',
      v_referee_name || ' আপনার কোড দিয়ে সাইনআপ করেছে — প্রথম রিচার্জে ১০% বোনাস পাবেন।',
      'info', '/referral'
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'paid' THEN
      PERFORM public.notify_user(
        NEW.referrer_id,
        'রেফারেল বোনাস জমা ✅',
        '৳ ' || COALESCE(NEW.bonus_amount, 0) || ' টাকা রেফারেল বোনাস ব্যালেন্সে যোগ হয়েছে।',
        'success', '/referral'
      );
      PERFORM public.notify_user(
        NEW.referee_id,
        'আপনার রেফারার বোনাস পেয়েছেন 🎁',
        'আপনার প্রথম রিচার্জের জন্য রেফারার ১০% বোনাস পেয়েছেন। ধন্যবাদ!',
        'success', '/referral'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_referral_notify_ins ON public.referrals;
DROP TRIGGER IF EXISTS trg_referral_notify_upd ON public.referrals;

CREATE TRIGGER trg_referral_notify_ins
AFTER INSERT ON public.referrals
FOR EACH ROW EXECUTE FUNCTION public.trg_referral_notify();

CREATE TRIGGER trg_referral_notify_upd
AFTER UPDATE ON public.referrals
FOR EACH ROW EXECUTE FUNCTION public.trg_referral_notify();
