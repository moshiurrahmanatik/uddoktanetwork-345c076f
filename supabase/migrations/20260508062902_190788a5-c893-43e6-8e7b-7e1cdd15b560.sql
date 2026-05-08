-- Public receipt RPC: returns minimal safe fields for any ledger service entry by id.
CREATE OR REPLACE FUNCTION public.get_receipt(p_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', le.id,
    'date', le.entry_date,
    'service', le.label,
    'quantity', le.quantity,
    'customer_fee', le.customer_fee,
    'govt_fee', le.govt_fee,
    'total', le.customer_fee * le.quantity,
    'paid', le.paid,
    'due_amount', le.due_amount,
    'customer_name', le.customer_name,
    'created_at', le.created_at,
    'org_name', p.full_name,
    'org_phone', p.phone,
    'org_address', p.address
  )
  FROM public.ledger_entries le
  LEFT JOIN public.profiles p ON p.user_id = le.user_id
  WHERE le.id = p_id AND le.kind = 'service'
$$;

GRANT EXECUTE ON FUNCTION public.get_receipt(uuid) TO anon, authenticated;