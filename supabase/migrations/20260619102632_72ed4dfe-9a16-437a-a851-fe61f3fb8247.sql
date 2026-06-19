
-- Add personal address (division, district, upazila, union, village) and office type to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS division text,
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS upazila text,
  ADD COLUMN IF NOT EXISTS union_name text,
  ADD COLUMN IF NOT EXISTS village text,
  ADD COLUMN IF NOT EXISTS office_type text,
  ADD COLUMN IF NOT EXISTS org_division text,
  ADD COLUMN IF NOT EXISTS org_address text,
  ADD COLUMN IF NOT EXISTS profile_completed_at timestamptz;

-- Helper: is the user's profile fully filled (personal address + office for udyokta)
CREATE OR REPLACE FUNCTION public.is_profile_complete(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = _user_id
      AND COALESCE(p.full_name,'') <> ''
      AND COALESCE(p.phone,'') <> ''
      AND COALESCE(p.division,'') <> ''
      AND COALESCE(p.district,'') <> ''
      AND COALESCE(p.upazila,'') <> ''
      AND (
        p.account_type IN ('shop','freelancer')
        OR (
          COALESCE(p.org_name,'') <> ''
          AND COALESCE(p.office_type,'') <> ''
          AND COALESCE(p.org_district,'') <> ''
          AND COALESCE(p.org_upazila,'') <> ''
        )
      )
  )
$$;
