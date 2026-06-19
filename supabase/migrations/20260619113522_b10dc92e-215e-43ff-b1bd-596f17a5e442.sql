
-- Speed up paginated reads of large per-user tables.
-- The current single-column (user_id) indexes force a sort over all of the
-- user's rows on every page, which is O(N) per page and dominates load time
-- (birth_records pagination alone accounts for ~53,000 seconds of total DB time).
-- Composite indexes match the actual ORDER BY clauses used by the client.

CREATE INDEX IF NOT EXISTS idx_birth_user_serial
  ON public.birth_records (user_id, serial);

CREATE INDEX IF NOT EXISTS idx_tax_user_created
  ON public.tax_records (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_voter_user_serial
  ON public.voter_records (user_id, serial);

CREATE INDEX IF NOT EXISTS idx_uploads_user_kind_uploaded
  ON public.uploads (user_id, kind, uploaded_at DESC);

-- Drop now-redundant single-column indexes (composite covers user_id filter)
DROP INDEX IF EXISTS public.idx_birth_user;
DROP INDEX IF EXISTS public.idx_tax_records_user;
DROP INDEX IF EXISTS public.idx_voter_user;
DROP INDEX IF EXISTS public.idx_uploads_user;

ANALYZE public.birth_records;
ANALYZE public.tax_records;
ANALYZE public.voter_records;
ANALYZE public.uploads;
