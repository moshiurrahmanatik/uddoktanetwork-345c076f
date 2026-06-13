UPDATE public.app_settings 
SET value = jsonb_build_object(
  'applications', 0,
  'birth_records', 0,
  'customers', 0,
  'ledger_entries', 0,
  'shop_products', 0,
  'shop_sales', 0,
  'tax_records', 0,
  'vgf_beneficiaries', 0,
  'voter_records', 0
)
WHERE key = 'row_limits';