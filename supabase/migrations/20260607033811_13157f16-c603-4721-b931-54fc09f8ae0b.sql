
CREATE OR REPLACE FUNCTION public.backfill_shop_consumable_usage(p_user_id uuid DEFAULT NULL)
RETURNS TABLE(processed_items integer, created_txns integer)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_item record;
  v_map record;
  v_qty numeric;
  v_unit_cost numeric;
  v_total_cost numeric;
  v_items int := 0;
  v_txns int := 0;
  v_extra jsonb;
  v_extra_item jsonb;
BEGIN
  v_owner := COALESCE(p_user_id, public.get_data_owner(auth.uid()));
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'No owner';
  END IF;
  IF v_owner <> public.get_data_owner(auth.uid()) AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  FOR v_item IN
    SELECT si.id, si.sale_id, si.product_id, si.quantity, si.extra_consumables, s.sale_date, si.user_id
    FROM public.shop_sale_items si
    JOIN public.shop_sales s ON s.id = si.sale_id
    WHERE si.user_id = v_owner
      AND NOT EXISTS (
        SELECT 1 FROM public.shop_consumable_txns t
        WHERE t.reference_sale_id = si.sale_id AND t.user_id = v_owner
      )
  LOOP
    v_items := v_items + 1;

    -- New multi-mapping
    IF v_item.product_id IS NOT NULL THEN
      FOR v_map IN
        SELECT pc.consumable_id, pc.qty_per_unit, c.unit_cost
        FROM public.shop_product_consumables pc
        JOIN public.shop_consumables c ON c.id = pc.consumable_id
        WHERE pc.product_id = v_item.product_id AND pc.manual_select = false
      LOOP
        v_qty := COALESCE(v_map.qty_per_unit, 0) * COALESCE(v_item.quantity, 0);
        IF v_qty > 0 THEN
          v_unit_cost := COALESCE(v_map.unit_cost, 0);
          v_total_cost := v_qty * v_unit_cost;
          INSERT INTO public.shop_consumable_txns(
            user_id, consumable_id, txn_type, quantity, unit_cost, total_cost,
            txn_date, reference_sale_id, notes
          ) VALUES (
            v_owner, v_map.consumable_id, 'usage', v_qty, v_unit_cost, v_total_cost,
            v_item.sale_date, v_item.sale_id, 'backfill'
          );
          UPDATE public.shop_consumables
            SET current_stock = current_stock - v_qty, updated_at = now()
          WHERE id = v_map.consumable_id AND user_id = v_owner;
          v_txns := v_txns + 1;
        END IF;
      END LOOP;
    END IF;

    -- extra_consumables JSON overrides on this line
    v_extra := COALESCE(v_item.extra_consumables, '[]'::jsonb);
    IF jsonb_typeof(v_extra) = 'array' THEN
      FOR v_extra_item IN SELECT * FROM jsonb_array_elements(v_extra)
      LOOP
        v_qty := COALESCE((v_extra_item->>'quantity')::numeric, 0);
        IF v_qty > 0 AND (v_extra_item->>'consumable_id') IS NOT NULL THEN
          SELECT unit_cost INTO v_unit_cost
            FROM public.shop_consumables
            WHERE id = (v_extra_item->>'consumable_id')::uuid AND user_id = v_owner;
          v_unit_cost := COALESCE(v_unit_cost, 0);
          v_total_cost := v_qty * v_unit_cost;
          INSERT INTO public.shop_consumable_txns(
            user_id, consumable_id, txn_type, quantity, unit_cost, total_cost,
            txn_date, reference_sale_id, notes
          ) VALUES (
            v_owner, (v_extra_item->>'consumable_id')::uuid, 'usage', v_qty, v_unit_cost, v_total_cost,
            v_item.sale_date, v_item.sale_id, 'backfill-extra'
          );
          UPDATE public.shop_consumables
            SET current_stock = current_stock - v_qty, updated_at = now()
          WHERE id = (v_extra_item->>'consumable_id')::uuid AND user_id = v_owner;
          v_txns := v_txns + 1;
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  processed_items := v_items;
  created_txns := v_txns;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.backfill_shop_consumable_usage(uuid) TO authenticated;
