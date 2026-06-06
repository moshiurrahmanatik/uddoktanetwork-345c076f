import { supabase } from "@/integrations/supabase/client";

export type ConsumableUsageItem = {
  product_id: string | null;
  quantity: number;
};

/**
 * For a list of sold items, find any products that map to a consumable and:
 *  - insert a usage txn (txn_type='usage'),
 *  - decrement current_stock on the consumable.
 * Silently no-ops for items without a consumable mapping.
 */
export async function applyConsumableUsageForSale(
  userId: string,
  saleId: string,
  items: ConsumableUsageItem[],
) {
  const productIds = items.map((it) => it.product_id).filter((x): x is string => !!x);
  if (productIds.length === 0) return;
  const { data: prods } = await supabase
    .from("shop_products")
    .select("id,consumable_id,consumable_qty_per_unit")
    .in("id", productIds);
  if (!prods?.length) return;

  // Aggregate per consumable
  const perConsumable = new Map<string, number>();
  for (const it of items) {
    const p = prods.find((x: any) => x.id === it.product_id) as any;
    if (!p?.consumable_id || !p?.consumable_qty_per_unit) continue;
    const used = Number(it.quantity) * Number(p.consumable_qty_per_unit);
    if (!used) continue;
    perConsumable.set(p.consumable_id, (perConsumable.get(p.consumable_id) ?? 0) + used);
  }
  if (perConsumable.size === 0) return;

  // Fetch consumables for unit_cost & current_stock
  const ids = Array.from(perConsumable.keys());
  const { data: cons } = await supabase
    .from("shop_consumables")
    .select("id,unit_cost,current_stock,output_per_unit")
    .in("id", ids);
  if (!cons?.length) return;

  const txns: any[] = [];
  for (const c of cons as any[]) {
    const qty = perConsumable.get(c.id) ?? 0;
    if (!qty) continue;
    // qty is in output-units (e.g. pages). Convert to input units for stock decrement.
    const outputPer = Number(c.output_per_unit) || 1;
    const stockUnits = qty / outputPer;
    const costPerOutput = (Number(c.unit_cost) || 0) / outputPer;
    txns.push({
      user_id: userId,
      consumable_id: c.id,
      txn_type: "usage",
      quantity: qty,
      unit_cost: costPerOutput,
      total_cost: qty * costPerOutput,
      reference_sale_id: saleId,
    });
    await supabase
      .from("shop_consumables")
      .update({ current_stock: Math.max(0, Number(c.current_stock) - stockUnits) })
      .eq("id", c.id);
  }
  if (txns.length) await supabase.from("shop_consumable_txns").insert(txns);
}
