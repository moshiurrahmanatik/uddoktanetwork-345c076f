
ALTER TABLE public.recharge_requests
  ADD COLUMN IF NOT EXISTS sender_msisdn text;
