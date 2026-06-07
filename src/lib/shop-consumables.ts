import { supabase } from "@/integrations/supabase/client";

export type ExtraConsumable = { consumable_id: string; quantity: number };

export type ConsumableUsageItem = {
  product_id: string | null;
  quantity: number;
  extra_consumables?: ExtraConsumable[]; // absolute output-unit qtys (e.g. sheets) chosen manually
};

export type ProductConsumableMap = {
  product_id: string;
  consumable_id: string;
  qty_per_unit: number; // output units per sold unit
  manual_select: boolean;
  consumable_name: string;
  unit: string;
  output_unit: string | null;
  unit_cost: number;
  output_per_unit: number;
};

/** Fetch product→consumable mappings (multi). Falls back to legacy single-mapping on shop_products. */
export async function fetchProductConsumableMap(productIds: string[]): Promise<Record<string, ProductConsumableMap[]>> {
  if (productIds.length === 0) return {};
  const [{ data: mappings }, { data: legacy }] = await Promise.all([
    supabase
      .from("shop_product_consumables")
      .select("product_id,consumable_id,qty_per_unit,manual_select")
      .in("product_id", productIds),
    supabase
      .from("shop_products")
      .select("id,consumable_id,consumable_qty_per_unit")
      .in("id", productIds),
  ]);

  const consumableIds = new Set<string>();
  (mappings ?? []).forEach((m: any) => consumableIds.add(m.consumable_id));
  (legacy ?? []).forEach((l: any) => { if (l.consumable_id) consumableIds.add(l.consumable_id); });
  if (consumableIds.size === 0) return {};

  const { data: cons } = await supabase
    .from("shop_consumables")
    .select("id,name,unit,output_unit,unit_cost,output_per_unit")
    .in("id", Array.from(consumableIds));
  const cMap = new Map<string, any>((cons ?? []).map((c: any) => [c.id, c]));

  const result: Record<string, ProductConsumableMap[]> = {};
  for (const m of (mappings ?? []) as any[]) {
    const c = cMap.get(m.consumable_id);
    if (!c) continue;
    (result[m.product_id] ||= []).push({
      product_id: m.product_id,
      consumable_id: m.consumable_id,
      qty_per_unit: Number(m.qty_per_unit) || 0,
      manual_select: !!m.manual_select,
      consumable_name: c.name,
      unit: c.unit,
      output_unit: c.output_unit,
      unit_cost: Number(c.unit_cost) || 0,
      output_per_unit: Number(c.output_per_unit) || 1,
    });
  }
  // Legacy fallback for products with no rows in mappings table
  for (const l of (legacy ?? []) as any[]) {
    if (result[l.id]?.length) continue;
    if (!l.consumable_id || !l.consumable_qty_per_unit) continue;
    const c = cMap.get(l.consumable_id);
    if (!c) continue;
    result[l.id] = [{
      product_id: l.id,
      consumable_id: l.consumable_id,
      qty_per_unit: Number(l.consumable_qty_per_unit) || 0,
      manual_select: false,
      consumable_name: c.name,
      unit: c.unit,
      output_unit: c.output_unit,
      unit_cost: Number(c.unit_cost) || 0,
      output_per_unit: Number(c.output_per_unit) || 1,
    }];
  }
  return result;
}

/**
 * For a list of sold items:
 *  - For each product, sum auto qty_per_unit × quantity (skip manual_select entries — those come from extra_consumables)
 *  - Add per-line extra_consumables (manual sheet counts)
 *  - Insert usage txns + decrement current_stock
 */
export async function applyConsumableUsageForSale(
  userId: string,
  saleId: string,
  items: ConsumableUsageItem[],
) {
  const productIds = items.map((it) => it.product_id).filter((x): x is string => !!x);
  const mapByProduct = await fetchProductConsumableMap(productIds);

  // Aggregate per consumable: output-unit qty
  const perConsumable = new Map<string, number>();
  for (const it of items) {
    const mappings = it.product_id ? (mapByProduct[it.product_id] ?? []) : [];
    for (const m of mappings) {
      if (m.manual_select) continue; // skip — comes from extra
      const used = Number(it.quantity) * Number(m.qty_per_unit);
      if (!used) continue;
      perConsumable.set(m.consumable_id, (perConsumable.get(m.consumable_id) ?? 0) + used);
    }
    for (const ex of it.extra_consumables ?? []) {
      const q = Number(ex.quantity) || 0;
      if (!q || !ex.consumable_id) continue;
      perConsumable.set(ex.consumable_id, (perConsumable.get(ex.consumable_id) ?? 0) + q);
    }
  }
  if (perConsumable.size === 0) return;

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
