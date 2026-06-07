import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { applyConsumableUsageForSale, fetchProductConsumableMap, type ProductConsumableMap } from "@/lib/shop-consumables";
import { CustomerPicker, type PickedCustomer, ensureCustomerSaved } from "./CustomerPicker";
import { SearchableItemPicker, type PickedItem, type PickerProduct } from "./SearchableItemPicker";
import type { ReceiptData } from "@/components/SaleReceipt";

export type SaleProduct = PickerProduct & { stock?: number; barcode?: string | null };

export function NewSaleForm({
  userId,
  products,
  initialCustomer,
  onSaved,
}: {
  userId: string;
  products: SaleProduct[];
  initialCustomer?: PickedCustomer;
  onSaved: (receipt?: ReceiptData) => void;
}) {
  const [customer, setCustomer] = useState<PickedCustomer>(initialCustomer ?? { id: null, name: "", phone: "" });
  const [cart, setCart] = useState<PickedItem[]>([]);
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [busy, setBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [consMap, setConsMap] = useState<Record<string, ProductConsumableMap[]>>({});

  useEffect(() => { if (initialCustomer) setCustomer(initialCustomer); }, [initialCustomer?.id]);

  // Load product→consumable map once
  useEffect(() => {
    const ids = products.map((p) => p.id);
    if (!ids.length) return;
    fetchProductConsumableMap(ids).then(setConsMap).catch(() => { /* ignore */ });
  }, [products.length]);

  const addByBarcode = (code: string) => {
    const p = products.find((x) => (x.barcode ?? "").trim() === code.trim());
    if (!p) return toast.error(`বারকোডে কোনো পণ্য নেই: ${code}`);
    addItem({ product_id: p.id, product_name: p.name, quantity: 1, unit_price: Number(p.sell_price) });
    toast.success(`যোগ হলো: ${p.name}`);
  };

  const addItem = (it: PickedItem) => {
    // Initialise extra_consumables for manual-select mappings
    const initExtra = it.product_id
      ? (consMap[it.product_id] ?? []).filter((m) => m.manual_select).map((m) => ({
          consumable_id: m.consumable_id, quantity: 0,
        }))
      : [];
    const enriched: PickedItem = { ...it, extra_consumables: initExtra };
    setCart((c) => {
      if (it.product_id) {
        const idx = c.findIndex((x) => x.product_id === it.product_id);
        if (idx >= 0) return c.map((x, i) => i === idx ? { ...x, quantity: x.quantity + it.quantity } : x);
      }
      return [...c, enriched];
    });
  };

  const updateItem = (i: number, patch: Partial<PickedItem>) =>
    setCart((c) => c.map((it, idx) => idx === i ? { ...it, ...patch } : it));
  const remove = (i: number) => setCart((c) => c.filter((_, idx) => idx !== i));

  const updateExtra = (i: number, consumableId: string, quantity: number) =>
    setCart((c) => c.map((it, idx) => {
      if (idx !== i) return it;
      const next = (it.extra_consumables ?? []).map((e) =>
        e.consumable_id === consumableId ? { ...e, quantity } : e);
      return { ...it, extra_consumables: next };
    }));

  const subtotal = cart.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const total = subtotal - (Number(discount) || 0);
  const due = total - (Number(paid) || 0);

  const save = async () => {
    if (cart.length === 0) return toast.error("কমপক্ষে একটি আইটেম যোগ করুন");
    setBusy(true);

    let custId: string | null = customer.id ?? null;
    if (customer.name.trim()) {
      try { custId = await ensureCustomerSaved(userId, customer); } catch { /* ignore */ }
    }

    const { data: sale, error } = await supabase.from("shop_sales").insert({
      user_id: userId,
      customer_name: customer.name.trim() || null,
      customer_phone: customer.phone?.trim() || null,
      subtotal,
      discount: Number(discount) || 0,
      total,
      paid: Number(paid) || 0,
      due,
      payment_method: paymentMethod,
    }).select("id,sale_date").single();
    if (error || !sale) { setBusy(false); return toast.error(error?.message ?? "ব্যর্থ"); }

    const items = cart.map((it) => ({
      sale_id: sale.id, user_id: userId,
      product_id: it.product_id, product_name: it.product_name,
      quantity: it.quantity, unit_price: it.unit_price, line_total: it.quantity * it.unit_price,
      extra_consumables: (it.extra_consumables ?? []).filter((e) => e.quantity > 0),
    }));
    const { error: ie } = await supabase.from("shop_sale_items").insert(items);
    if (ie) { setBusy(false); return toast.error(ie.message); }

    try {
      await applyConsumableUsageForSale(
        userId,
        sale.id,
        cart.map((it) => ({
          product_id: it.product_id, quantity: it.quantity,
          extra_consumables: it.extra_consumables,
        })),
      );
    } catch (e: any) {
      console.error("consumable auto-deduct failed", e);
      toast.warning("কাগজ/কালি অটো-হিসাব হয়নি — পণ্য ম্যাপিং দেখুন");
    }

    setBusy(false);
    toast.success("বিক্রয় সংরক্ষিত" + (custId && !customer.id ? " · নতুন গ্রাহক যোগ" : ""));
    const receipt: ReceiptData = {
      saleId: sale.id,
      date: (sale as { sale_date?: string }).sale_date ?? new Date().toISOString().slice(0, 10),
      customerName: customer.name.trim() || null,
      customerPhone: customer.phone?.trim() || null,
      items: cart.map((it) => ({ product_name: it.product_name, quantity: it.quantity, unit_price: it.unit_price })),
      subtotal,
      discount: Number(discount) || 0,
      total,
      paid: Number(paid) || 0,
      due,
      paymentMethod,
    };
    onSaved(receipt);
  };

  return (
    <div className="space-y-3">
      <CustomerPicker userId={userId} value={customer} onChange={setCustomer} />

      <Card className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold">আইটেম</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setScanOpen(true)}>
            <ScanLine className="h-4 w-4 mr-1" /> বারকোড
          </Button>
        </div>
        <SearchableItemPicker products={products} onAdd={addItem} />
      </Card>

      {cart.length > 0 && (
        <Card className="p-2 space-y-2">
          {cart.map((it, i) => {
            const manuals = it.product_id ? (consMap[it.product_id] ?? []).filter((m) => m.manual_select) : [];
            return (
              <div key={i} className="space-y-1 border-b last:border-b-0 pb-2 last:pb-0">
                <div className="flex items-center gap-1 text-sm">
                  <Input value={it.product_name} onChange={(e) => updateItem(i, { product_name: e.target.value })}
                    className="flex-1 h-8" />
                  <Input type="number" value={it.quantity} onChange={(e) => updateItem(i, { quantity: Number(e.target.value) || 0 })} className="w-14 h-8" />
                  <span>×</span>
                  <Input type="number" value={it.unit_price} onChange={(e) => updateItem(i, { unit_price: Number(e.target.value) || 0 })} className="w-20 h-8" />
                  <span className="w-20 text-right font-semibold">৳{(it.quantity * it.unit_price).toLocaleString("bn-BD")}</span>
                  <Button size="icon" variant="ghost" onClick={() => remove(i)}><X className="h-3 w-3" /></Button>
                </div>
                {manuals.length > 0 && (
                  <div className="ml-2 pl-2 border-l-2 border-primary/30 space-y-1">
                    <p className="text-[10px] text-muted-foreground">কতটি ব্যবহৃত? (অটো-হিসাব)</p>
                    {manuals.map((m) => {
                      const cur = (it.extra_consumables ?? []).find((e) => e.consumable_id === m.consumable_id)?.quantity ?? 0;
                      return (
                        <div key={m.consumable_id} className="flex items-center gap-2 text-xs">
                          <span className="flex-1 truncate">{m.consumable_name}</span>
                          <Input type="number" min="0" value={cur}
                            onChange={(e) => updateExtra(i, m.consumable_id, Number(e.target.value) || 0)}
                            className="w-16 h-7" />
                          <span className="text-[10px] text-muted-foreground w-12">{m.output_unit || m.unit}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      <div className="space-y-1 text-sm border-t pt-2">
        <div className="flex justify-between"><span>সাবটোটাল</span><b>৳{subtotal.toLocaleString("bn-BD")}</b></div>
        <div className="flex justify-between items-center gap-2"><span>ছাড়</span><Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-24 h-8 text-right" /></div>
        <div className="flex justify-between text-base"><span>মোট</span><b>৳{total.toLocaleString("bn-BD")}</b></div>
        <div className="flex justify-between items-center gap-2"><span>পরিশোধিত</span><Input type="number" value={paid} onChange={(e) => setPaid(e.target.value)} className="w-24 h-8 text-right" /></div>
        <div className="flex justify-between"><span>বাকি</span><b className={due > 0 ? "text-rose-600" : "text-emerald-600"}>৳{due.toLocaleString("bn-BD")}</b></div>
        <div className="flex gap-2 pt-1">
          {["cash", "bkash", "nagad", "card"].map((m) => (
            <button key={m} type="button" onClick={() => setPaymentMethod(m)}
              className={`px-3 py-1 rounded-md text-xs ${paymentMethod === m ? "bg-primary text-primary-foreground" : "border"}`}>{m}</button>
          ))}
        </div>
      </div>

      <Button onClick={save} disabled={busy || cart.length === 0} className="w-full">
        {busy ? "সংরক্ষণ…" : "বিক্রয় সংরক্ষণ"}
      </Button>
      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={addByBarcode} title="পণ্য স্ক্যান করুন" />
    </div>
  );
}
