UPDATE public.ledger_entries le
SET entry_date = a.created_at::date
FROM public.applications a
WHERE le.application_id = a.id
  AND le.entry_date IS DISTINCT FROM a.created_at::date;