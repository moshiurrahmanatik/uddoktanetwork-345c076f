import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Minus, X, ScanLine, Trash2, Printer, Save,
  Calendar, Percent, Wallet, StickyNote, AlertTriangle,
  ShoppingBag, Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { applyConsumableUsageForSale, fetchProductConsumableMap, type ProductConsumableMap } from "@/lib/shop-consumables";
import { CustomerPicker, type PickedCustomer, ensureCustomerSaved } from "./CustomerPicker";
import { SearchableItemPicker, type PickedItem, type PickerProduct } from "./SearchableItemPicker";
import type { ReceiptData } from "@/components/SaleReceipt";

export type SaleProduct = PickerProduct & { stock?: number; barcode?: string | null };

const PAYMENT_METHODS = [
  { k: "cash", l: "ক্যাশ" },
  { k: "bkash", l: "বিকাশ" },
  { k: "nagad", l: "নগদ" },
  { k: "card", l: "কার্ড" },
] as const;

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
  const [saleDate, setSaleDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [cart, setCart] = useState<PickedItem[]>([]);
  const [discount, setDiscount] = useState("0");
  const [discountMode, setDiscountMode] = useState<"amount" | "percent">("amount");
  const [paid, setPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [consMap, setConsMap] = useState<Record<string, ProductConsumableMap[]>>({});

  useEffect(() => { if (initialCustomer) setCustomer(initialCustomer); }, [initialCustomer?.id]);

  useEffect(() => {
    const ids = products.map((p) => p.id);
    if (!ids.length) return;
    fetchProductConsumableMap(ids).then(setConsMap).catch(() => { /* ignore */ });
  }, [products.length]);

  // ---- Cart ops ----
  const stockOf = (pid: string | null) => products.find((p) => p.id === pid)?.stock;
  const stockWarn = (it: PickedItem) => {
    if (!it.product_id) return null;
    const p = products.find((x) => x.id === it.product_id);
    if (!p || p.kind === "service" || p.stock == null) return null;
    if (it.quantity > Number(p.stock)) return `স্টকে আছে মাত্র ${p.stock}`;
    return null;
  };

  const addByBarcode = (code: string) => {
    const p = products.find((x) => (x.barcode ?? "").trim() === code.trim());
    if (!p) return toast.error(`বারকোডে কোনো পণ্য নেই: ${code}`);
    addItem({ product_id: p.id, product_name: p.name, quantity: 1, unit_price: Number(p.sell_price) });
    toast.success(`যোগ হলো: ${p.name}`);
  };

  const addItem = (it: PickedItem) => {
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
  const incQty = (i: number) => setCart((c) => c.map((it, idx) => idx === i ? { ...it, quantity: it.quantity + 1 } : it));
  const decQty = (i: number) => setCart((c) => c.map((it, idx) => idx === i ? { ...it, quantity: Math.max(1, it.quantity - 1) } : it));
  const remove = (i: number) => setCart((c) => c.filter((_, idx) => idx !== i));
  const clearCart = () => {
    if (cart.length === 0) return;
    if (!confirm("কার্ট খালি করবেন?")) return;
    setCart([]);
  };
  const updateExtra = (i: number, consumableId: string, quantity: number) =>
    setCart((c) => c.map((it, idx) => {
      if (idx !== i) return it;
      const next = (it.extra_consumables ?? []).map((e) =>
        e.consumable_id === consumableId ? { ...e, quantity } : e);
      return { ...it, extra_consumables: next };
    }));

  // ---- Totals ----
  const subtotal = useMemo(() => cart.reduce((s, it) => s + it.quantity * it.unit_price, 0), [cart]);
  const totalItems = useMemo(() => cart.length, [cart]);
  const totalQty = useMemo(() => cart.reduce((s, it) => s + it.quantity, 0), [cart]);

  const discountAmount = useMemo(() => {
    const v = Number(discount) || 0;
    if (discountMode === "percent") return Math.min(subtotal, Math.round((subtotal * v) / 100));
    return Math.min(subtotal, v);
  }, [discount, discountMode, subtotal]);

  const total = Math.max(0, subtotal - discountAmount);
  const paidN = Number(paid) || 0;
  const due = total - paidN;
  const change = paidN > total ? paidN - total : 0;

  // Quick paid presets
  const setPaidFull = () => setPaid(String(total));
  const setPaidHalf = () => setPaid(String(Math.round(total / 2)));
  const setPaidZero = () => setPaid("0");

  // ---- Save ----
  const save = async (alsoPrint: boolean) => {
    if (cart.length === 0) return toast.error("কমপক্ষে একটি আইটেম যোগ করুন");
    if (cart.some((it) => !it.product_name.trim())) return toast.error("সব আইটেমের নাম দিন");
    setBusy(true);

    let custId: string | null = customer.id ?? null;
    if (customer.name.trim()) {
      try { custId = await ensureCustomerSaved(userId, customer); } catch { /* ignore */ }
    }

    const { data: sale, error } = await supabase.from("shop_sales").insert({
      user_id: userId,
      sale_date: saleDate,
      customer_name: customer.name.trim() || null,
      customer_phone: customer.phone?.trim() || null,
      subtotal,
      discount: discountAmount,
      total,
      paid: paidN,
      due: Math.max(0, due),
      payment_method: paymentMethod,
      notes: notes.trim() || null,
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
      date: (sale as { sale_date?: string }).sale_date ?? saleDate,
      customerName: customer.name.trim() || null,
      customerPhone: customer.phone?.trim() || null,
      items: cart.map((it) => ({ product_name: it.product_name, quantity: it.quantity, unit_price: it.unit_price })),
      subtotal,
      discount: discountAmount,
      total,
      paid: paidN,
      due: Math.max(0, due),
      paymentMethod,
    };
    onSaved(alsoPrint ? receipt : undefined);
  };

  const fmt = (n: number) => `৳${Number(n || 0).toLocaleString("bn-BD")}`;

  return (
    <div className="space-y-3">
      {/* Customer + Date */}
      <Card className="p-3 space-y-2 border-border/60 bg-card/40">
        <CustomerPicker userId={userId} value={customer} onChange={setCustomer} />
        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <label className="text-[11px] text-muted-foreground">তারিখ</label>
          <Input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} className="h-8 flex-1 text-xs" />
        </div>
      </Card>

      {/* Item picker */}
      <Card className="p-3 space-y-2 border-border/60 bg-card/40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5 text-primary" />
            <p className="text-xs font-semibold">আইটেম যোগ করুন</p>
            {totalItems > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {totalItems}টি · {totalQty} পরিমাণ
              </span>
            )}
          </div>
          <div className="flex gap-1">
            <Button type="button" size="sm" variant="outline" onClick={() => setScanOpen(true)} className="h-7 px-2 text-xs">
              <ScanLine className="h-3.5 w-3.5 mr-1" /> স্ক্যান
            </Button>
            {cart.length > 0 && (
              <Button type="button" size="sm" variant="ghost" onClick={clearCart} className="h-7 px-2 text-xs text-rose-600 hover:text-rose-700">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
        <SearchableItemPicker products={products} onAdd={addItem} />
      </Card>

      {/* Cart items */}
      {cart.length > 0 && (
        <Card className="p-2 space-y-2 border-border/60 bg-card/40">
          {cart.map((it, i) => {
            const manuals = it.product_id ? (consMap[it.product_id] ?? []).filter((m) => m.manual_select) : [];
            const warn = stockWarn(it);
            const lineTotal = it.quantity * it.unit_price;
            const stock = stockOf(it.product_id);
            return (
              <div key={i} className="rounded-lg border border-border/40 bg-background/40 p-2 space-y-1.5">
                <div className="flex items-start gap-1.5">
                  <Input
                    value={it.product_name}
                    onChange={(e) => updateItem(i, { product_name: e.target.value })}
                    className="h-8 flex-1 text-sm font-medium"
                  />
                  <Button size="icon" variant="ghost" onClick={() => remove(i)} className="h-7 w-7 shrink-0">
                    <X className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  {/* Stepper */}
                  <div className="flex items-center rounded-md border border-border/60 bg-background">
                    <button type="button" onClick={() => decQty(i)}
                      className="grid h-7 w-7 place-items-center text-muted-foreground hover:bg-muted">
                      <Minus className="h-3 w-3" />
                    </button>
                    <Input
                      type="number"
                      value={it.quantity}
                      onChange={(e) => updateItem(i, { quantity: Number(e.target.value) || 0 })}
                      className="h-7 w-12 border-0 bg-transparent p-0 text-center text-xs shadow-none focus-visible:ring-0"
                    />
                    <button type="button" onClick={() => incQty(i)}
                      className="grid h-7 w-7 place-items-center text-muted-foreground hover:bg-muted">
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="text-xs text-muted-foreground">×</span>
                  <Input
                    type="number"
                    value={it.unit_price}
                    onChange={(e) => updateItem(i, { unit_price: Number(e.target.value) || 0 })}
                    className="h-7 w-20 text-xs"
                  />
                  <div className="ml-auto text-sm font-bold text-primary">{fmt(lineTotal)}</div>
                </div>
                {(warn || (stock != null && it.product_id)) && (
                  <div className="flex items-center gap-2 text-[10px]">
                    {warn ? (
                      <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-700">
                        <AlertTriangle className="h-3 w-3" /> {warn}
                      </span>
                    ) : stock != null && (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700">স্টক: {stock}</span>
                    )}
                  </div>
                )}
                {manuals.length > 0 && (
                  <div className="ml-1 mt-1 border-l-2 border-primary/30 pl-2 space-y-1">
                    <p className="text-[10px] text-muted-foreground">কতটি ব্যবহৃত? (অটো-হিসাব)</p>
                    {manuals.map((m) => {
                      const cur = (it.extra_consumables ?? []).find((e) => e.consumable_id === m.consumable_id)?.quantity ?? 0;
                      return (
                        <div key={m.consumable_id} className="flex items-center gap-2 text-xs">
                          <span className="flex-1 truncate">{m.consumable_name}</span>
                          <Input type="number" min="0" value={cur}
                            onChange={(e) => updateExtra(i, m.consumable_id, Number(e.target.value) || 0)}
                            className="h-7 w-16" />
                          <span className="w-12 text-[10px] text-muted-foreground">{m.output_unit || m.unit}</span>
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

      {/* Summary */}
      <Card className="p-3 space-y-2 border-border/60 bg-gradient-to-br from-primary/5 to-card/40">
        <div className="flex items-center gap-1.5">
          <Receipt className="h-3.5 w-3.5 text-primary" />
          <p className="text-xs font-semibold">হিসাব</p>
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">সাবটোটাল</span>
          <b>{fmt(subtotal)}</b>
        </div>

        {/* Discount with mode toggle */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground flex-1">ছাড়</span>
          <div className="flex items-center rounded-md border border-border/60 bg-background overflow-hidden">
            <button type="button" onClick={() => setDiscountMode("amount")}
              className={`px-2 py-1 text-[10px] ${discountMode === "amount" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>৳</button>
            <button type="button" onClick={() => setDiscountMode("percent")}
              className={`px-2 py-1 text-[10px] ${discountMode === "percent" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              <Percent className="h-3 w-3" />
            </button>
          </div>
          <Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="h-8 w-20 text-right text-sm" />
        </div>
        {discountMode === "percent" && discountAmount > 0 && (
          <div className="text-right text-[10px] text-muted-foreground">= −{fmt(discountAmount)}</div>
        )}

        <div className="flex justify-between rounded-lg bg-primary/10 px-3 py-2 text-base">
          <span className="font-semibold">মোট</span>
          <b className="text-primary">{fmt(total)}</b>
        </div>

        {/* Paid */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground flex-1">পরিশোধিত</span>
            <Input type="number" value={paid} onChange={(e) => setPaid(e.target.value)} className="h-8 w-28 text-right text-sm" />
          </div>
          <div className="flex gap-1">
            <button type="button" onClick={setPaidFull}
              className="flex-1 rounded-md border border-border/60 px-2 py-1 text-[10px] hover:bg-primary hover:text-primary-foreground transition">পুরো</button>
            <button type="button" onClick={setPaidHalf}
              className="flex-1 rounded-md border border-border/60 px-2 py-1 text-[10px] hover:bg-primary hover:text-primary-foreground transition">অর্ধেক</button>
            <button type="button" onClick={setPaidZero}
              className="flex-1 rounded-md border border-border/60 px-2 py-1 text-[10px] hover:bg-rose-500 hover:text-white transition">বাকি</button>
          </div>
        </div>

        {/* Due / Change */}
        {change > 0 ? (
          <div className="flex justify-between rounded-md bg-emerald-500/10 px-3 py-1.5 text-sm">
            <span className="font-medium text-emerald-700">ফেরত</span>
            <b className="text-emerald-700">{fmt(change)}</b>
          </div>
        ) : (
          <div className={`flex justify-between rounded-md px-3 py-1.5 text-sm ${due > 0 ? "bg-rose-500/10" : "bg-muted/40"}`}>
            <span className="font-medium">বাকি</span>
            <b className={due > 0 ? "text-rose-600" : "text-emerald-600"}>{fmt(Math.max(0, due))}</b>
          </div>
        )}

        {/* Payment methods */}
        <div>
          <div className="text-[10px] text-muted-foreground mb-1">পেমেন্ট মাধ্যম</div>
          <div className="grid grid-cols-4 gap-1">
            {PAYMENT_METHODS.map((m) => (
              <button key={m.k} type="button" onClick={() => setPaymentMethod(m.k)}
                className={`rounded-md border px-2 py-1.5 text-[11px] transition ${paymentMethod === m.k ? "border-primary bg-primary text-primary-foreground" : "border-border/60 hover:bg-muted"}`}>
                {m.l}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <StickyNote className="h-3 w-3 text-muted-foreground" />
            <label className="text-[10px] text-muted-foreground">নোট (ঐচ্ছিক)</label>
          </div>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="যেকোনো অতিরিক্ত তথ্য…"
            className="min-h-[44px] text-xs resize-none"
          />
        </div>
      </Card>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2 sticky bottom-0 bg-background pt-1">
        <Button onClick={() => save(false)} disabled={busy || cart.length === 0} variant="outline" className="h-10">
          <Save className="h-4 w-4 mr-1.5" />
          {busy ? "…" : "সংরক্ষণ"}
        </Button>
        <Button onClick={() => save(true)} disabled={busy || cart.length === 0} className="h-10">
          <Printer className="h-4 w-4 mr-1.5" />
          {busy ? "…" : "সংরক্ষণ + প্রিন্ট"}
        </Button>
      </div>

      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={addByBarcode} title="পণ্য স্ক্যান করুন" />
    </div>
  );
}
