CREATE OR REPLACE FUNCTION public.get_tax_receipt(p_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', tr.id,
    'holding_no', tr.holding_no,
    'taxpayer_name', tr.taxpayer_name,
    'father_name', tr.father_name,
    'address', tr.address,
    'ward', tr.ward,
    'mobile', tr.mobile,
    'nid', tr.nid,
    'total_tax', tr.total_tax,
    'paid_amount', tr.paid_amount,
    'due_amount', tr.due_amount,
    'yearly_dues', tr.yearly_dues,
    'year', tr.year,
    'created_at', tr.created_at,
    'org_name', p.full_name,
    'org_phone', p.phone,
    'org_address', p.address
  )
  FROM public.tax_records tr
  LEFT JOIN public.profiles p ON p.user_id = tr.user_id
  WHERE tr.id = p_id
$$;