
-- Add verification_status column to receipt-bearing tables
ALTER TABLE public.ledger_entries ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'verified';
ALTER TABLE public.tax_records ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'verified';
ALTER TABLE public.shop_sales ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'verified';

-- Update existing receipt RPCs to include verification_status
CREATE OR REPLACE FUNCTION public.get_receipt(p_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', le.id, 'date', le.entry_date, 'service', le.label,
    'quantity', le.quantity, 'customer_fee', le.customer_fee, 'govt_fee', le.govt_fee,
    'total', le.customer_fee * le.quantity, 'paid', le.paid, 'due_amount', le.due_amount,
    'customer_name', le.customer_name, 'created_at', le.created_at,
    'verification_status', le.verification_status,
    'org_name', p.full_name, 'org_phone', p.phone, 'org_address', p.address
  )
  FROM public.ledger_entries le
  LEFT JOIN public.profiles p ON p.user_id = le.user_id
  WHERE le.id = p_id AND le.kind = 'service'
$$;

CREATE OR REPLACE FUNCTION public.get_tax_receipt(p_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', tr.id, 'holding_no', tr.holding_no, 'taxpayer_name', tr.taxpayer_name,
    'father_name', tr.father_name, 'address', tr.address, 'ward', tr.ward,
    'mobile', tr.mobile, 'nid', tr.nid, 'total_tax', tr.total_tax,
    'paid_amount', tr.paid_amount, 'due_amount', tr.due_amount,
    'yearly_dues', tr.yearly_dues, 'year', tr.year, 'created_at', tr.created_at,
    'verification_status', tr.verification_status,
    'org_name', p.full_name, 'org_phone', p.phone, 'org_address', p.address
  )
  FROM public.tax_records tr
  LEFT JOIN public.profiles p ON p.user_id = tr.user_id
  WHERE tr.id = p_id
$$;

-- New sale receipt RPC (publicly readable by id for QR verification)
CREATE OR REPLACE FUNCTION public.get_sale_receipt(p_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', s.id, 'date', s.sale_date, 'customer_name', s.customer_name,
    'customer_phone', s.customer_phone, 'subtotal', s.subtotal, 'discount', s.discount,
    'total', s.total, 'paid', s.paid, 'due', s.due, 'payment_method', s.payment_method,
    'created_at', s.created_at, 'verification_status', s.verification_status,
    'org_name', p.full_name, 'org_phone', p.phone, 'org_address', p.address,
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'product_name', si.product_name, 'quantity', si.quantity, 'unit_price', si.unit_price
      ) ORDER BY si.created_at) FROM public.shop_sale_items si WHERE si.sale_id = s.id
    ), '[]'::jsonb)
  )
  FROM public.shop_sales s
  LEFT JOIN public.profiles p ON p.user_id = s.user_id
  WHERE s.id = p_id
$$;

GRANT EXECUTE ON FUNCTION public.get_sale_receipt(uuid) TO anon, authenticated;

-- Owner-only update of verification status across receipt kinds
CREATE OR REPLACE FUNCTION public.set_verification_status(p_kind text, p_id uuid, p_status text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_owner uuid; v_rows int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF p_status NOT IN ('verified','pending','revoked','disputed') THEN
    RAISE EXCEPTION 'invalid status %', p_status;
  END IF;

  IF p_kind = 'service' THEN
    UPDATE public.ledger_entries SET verification_status = p_status
      WHERE id = p_id AND user_id = auth.uid();
  ELSIF p_kind = 'tax' THEN
    UPDATE public.tax_records SET verification_status = p_status
      WHERE id = p_id AND user_id = auth.uid();
  ELSIF p_kind = 'sale' THEN
    UPDATE public.shop_sales SET verification_status = p_status
      WHERE id = p_id AND user_id = auth.uid();
  ELSE
    RAISE EXCEPTION 'unknown kind %', p_kind;
  END IF;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_verification_status(text, uuid, text) TO authenticated;
