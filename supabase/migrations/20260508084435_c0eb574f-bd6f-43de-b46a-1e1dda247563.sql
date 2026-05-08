CREATE OR REPLACE FUNCTION public.set_user_id_to_data_owner()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.user_id := public.get_data_owner(auth.uid());
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'applications','birth_records','voter_records','customers',
    'ledger_entries','nid_scans','uploads','vgf_programs','vgf_beneficiaries'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_owner_user_id ON public.%I', t);
    EXECUTE format(
      'CREATE TRIGGER set_owner_user_id BEFORE INSERT ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_user_id_to_data_owner()', t
    );
  END LOOP;
END $$;