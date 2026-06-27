import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, X, ShoppingCart, Printer, Pencil, SlidersHorizontal, PackageOpen } from "lucide-react";
import { toast } from "sonner";
import { SaleReceiptDialog, type ReceiptData } from "@/components/SaleReceipt";
import { applyConsumableUsageForSale } from "@/lib/shop-consumables";
import { NewSaleForm } from "@/components/shop/NewSaleForm";
import { CustomerPicker, type PickedCustomer, ensureCustomerSaved } from "@/components/shop/CustomerPicker";
import { SearchableItemPicker } from "@/components/shop/SearchableItemPicker";

export const Route = createFileRoute("/shop/sales")({
  head: () => ({ meta: [{ title: "বেচাকেনা — দোকান" }] }),
  component: SalesPage,
});

type Sale = {
  id: string; sale_date: string; customer_name: string | null; customer_phone: string | null;
  subtotal: number; discount: number;
  total: number; paid: number; due: number; payment_method: string | null; notes: string | null;
};
type Product = { id: string; name: string; sell_price: number; stock: number; unit: string | null; barcode: string | null; kind: "product" | "service"; category: string | null };
type CartItem = { product_id: string | null; product_name: string; quantity: number; unit_price: number; extra_consumables?: { consumable_id: string; quantity: number }[] };

function SalesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [editing, setEditing] = useState<Sale | null>(null);

  const load = async () => {
    setLoading(true);
    const [s, p] = await Promise.all([
      supabase.from("shop_sales").select("id,sale_date,customer_name,customer_phone,subtotal,discount,total,paid,due,payment_method,notes").order("created_at", { ascending: false }).limit(100),
      supabase.from("shop_products").select("id,name,sell_price,stock,unit,barcode,kind,category").eq("active", true).order("name"),
    ]);
    setSales((s.data as Sale[]) ?? []);
    setProducts((p.data as Product[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const remove = async (id: string) => {
    if (!confirm("এই বিক্রয়টি মুছবেন? স্টক ফেরত যাবে।")) return;
    const { error } = await supabase.from("shop_sales").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  const printExisting = async (s: Sale) => {
    const { data, error } = await supabase
      .from("shop_sale_items")
      .select("product_name,quantity,unit_price")
      .eq("sale_id", s.id);
    if (error) return toast.error(error.message);
    const items = (data ?? []) as { product_name: string; quantity: number; unit_price: number }[];
    const subtotal = items.reduce((a, b) => a + Number(b.quantity) * Number(b.unit_price), 0);
    setReceiptData({
      saleId: s.id,
      date: s.sale_date,
      customerName: s.customer_name,
      customerPhone: s.customer_phone,
      items,
      subtotal,
      discount: Math.max(0, subtotal - Number(s.total)),
      total: Number(s.total),
      paid: Number(s.paid),
      due: Number(s.due),
      paymentMethod: s.payment_method,
    });
    setReceiptOpen(true);
  };

  const [query, setQuery] = useState("");
  const filtered = sales.filter((s) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (s.customer_name ?? "").toLowerCase().includes(q)
      || (s.customer_phone ?? "").toLowerCase().includes(q)
      || s.sale_date.includes(q);
  });
  const totals = filtered.reduce(
    (a, s) => ({ total: a.total + Number(s.total), paid: a.paid + Number(s.paid), due: a.due + Number(s.due) }),
    { total: 0, paid: 0, due: 0 },
  );

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-bold leading-tight sm:text-xl">বেচাকেনা</h1>
          <p className="text-[11px] text-muted-foreground">{filtered.length}টি বিক্রয়</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-8 rounded-full px-3 text-xs"><Plus className="h-3.5 w-3.5 mr-1" /> নতুন</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>নতুন বিক্রয় রসিদ</DialogTitle></DialogHeader>
            <NewSaleForm
              userId={user?.id ?? ""}
              products={products}
              onSaved={(receipt) => {
                setOpen(false);
                load();
                if (receipt) { setReceiptData(receipt); setReceiptOpen(true); }
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-card/40 p-2 text-center">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">মোট</div>
          <div className="text-sm font-bold">৳{totals.total.toLocaleString("bn-BD")}</div>
        </div>
        <div className="border-x border-border/60">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">পরিশোধিত</div>
          <div className="text-sm font-bold text-emerald-600">৳{totals.paid.toLocaleString("bn-BD")}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">বাকি</div>
          <div className={`text-sm font-bold ${totals.due > 0 ? "text-rose-600" : "text-muted-foreground"}`}>৳{totals.due.toLocaleString("bn-BD")}</div>
        </div>
      </div>

      {/* Search */}
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="গ্রাহক / ফোন / তারিখ খুঁজুন"
        className="h-9 rounded-full bg-card/40 text-sm"
      />

      {loading ? (
        <div className="space-y-1.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted/40" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-card/30 divide-y divide-border/50">
          {filtered.length === 0 && (
            <div className="flex flex-col items-center gap-1 py-10 text-xs text-muted-foreground">
              <ShoppingCart className="h-5 w-5 opacity-60" />
              <span>কোনো বিক্রয় নেই</span>
            </div>
          )}
          {filtered.map((s) => {
            const due = Number(s.due);
            return (
              <div key={s.id} className="group flex items-center gap-2 px-2.5 py-2 transition-colors hover:bg-muted/40">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                  <ShoppingCart className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-medium leading-tight">{s.customer_name || "ক্যাশ গ্রাহক"}</p>
                    {due > 0 && <span className="rounded-full bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600">বাকি ৳{due.toLocaleString("bn-BD")}</span>}
                  </div>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {s.sale_date}{s.payment_method ? ` • ${s.payment_method}` : ""}{s.customer_phone ? ` • ${s.customer_phone}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold leading-tight">৳{Number(s.total).toLocaleString("bn-BD")}</div>
                  <div className="text-[10px] text-emerald-600">৳{Number(s.paid).toLocaleString("bn-BD")}</div>
                </div>
                <div className="flex items-center opacity-70 transition-opacity group-hover:opacity-100">
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => printExisting(s)} title="রসিদ প্রিন্ট">
                    <Printer className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditing(s)} title="এডিট">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => remove(s.id)} title="মুছুন">
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <SaleReceiptDialog open={receiptOpen} onOpenChange={setReceiptOpen} data={receiptData} />
      <EditSaleDialog
        sale={editing}
        products={products}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }}
      />
    </div>
  );
}


function EditSaleDialog({ sale, products, onClose, onSaved }: { sale: Sale | null; products: Product[]; onClose: () => void; onSaved: () => void }) {
  const [customer, setCustomer] = useState<PickedCustomer>({ id: null, name: "", phone: "" });
  const [date, setDate] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<CartItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);

  useEffect(() => {
    if (!sale) return;
    setCustomer({ id: null, name: sale.customer_name ?? "", phone: sale.customer_phone ?? "" });
    setDate(sale.sale_date);
    setDiscount(String(sale.discount ?? 0));
    setPaid(String(sale.paid ?? 0));
    setMethod(sale.payment_method ?? "cash");
    setNotes(sale.notes ?? "");
    setLoadingItems(true);
    supabase.from("shop_sale_items")
      .select("product_id,product_name,quantity,unit_price,extra_consumables")
      .eq("sale_id", sale.id)
      .then(({ data }) => {
        setItems((data ?? []).map((it: any) => ({
          product_id: it.product_id ?? null,
          product_name: it.product_name,
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
          extra_consumables: Array.isArray(it.extra_consumables) ? it.extra_consumables : [],
        })));
        setLoadingItems(false);
      });
  }, [sale]);

  if (!sale) return null;
  const subtotal = items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const total = subtotal - (Number(discount) || 0);
  const due = total - (Number(paid) || 0);

  const updateItem = (i: number, patch: Partial<CartItem>) =>
    setItems((c) => c.map((it, idx) => idx === i ? { ...it, ...patch } : it));
  const removeItem = (i: number) => setItems((c) => c.filter((_, idx) => idx !== i));

  const save = async () => {
    if (items.length === 0) return toast.error("কমপক্ষে একটি আইটেম রাখুন");
    if (items.some((it) => !it.product_name.trim())) return toast.error("সব আইটেমের নাম দিন");
    setBusy(true);
    // Ensure customer
    const { data: srow } = await supabase.from("shop_sales").select("user_id").eq("id", sale.id).single();
    const uid = (srow as any)?.user_id;
    if (customer.name.trim() && uid) {
      try { await ensureCustomerSaved(uid, customer); } catch { /* ignore */ }
    }

    const { error: uerr } = await supabase.from("shop_sales").update({
      sale_date: date,
      customer_name: customer.name.trim() || null,
      customer_phone: customer.phone?.trim() || null,
      subtotal,
      discount: Number(discount) || 0,
      total, paid: Number(paid) || 0, due,
      payment_method: method,
      notes: notes.trim() || null,
    }).eq("id", sale.id);
    if (uerr) { setBusy(false); return toast.error(uerr.message); }

    await supabase.from("shop_sale_items").delete().eq("sale_id", sale.id);
    const rows = items.map((it) => ({
      sale_id: sale.id,
      user_id: uid,
      product_id: it.product_id,
      product_name: it.product_name.trim(),
      quantity: it.quantity,
      unit_price: it.unit_price,
      line_total: it.quantity * it.unit_price,
      extra_consumables: (it.extra_consumables ?? []).filter((e) => e.quantity > 0),
    }));
    const { error: ierr } = await supabase.from("shop_sale_items").insert(rows);
    if (ierr) { setBusy(false); return toast.error(ierr.message); }

    // Re-apply consumable usage: delete old txns for this sale then re-run
    if (uid) {
      try {
        await supabase.from("shop_consumable_txns").delete().eq("reference_sale_id", sale.id);
        await applyConsumableUsageForSale(uid, sale.id, items.map((it) => ({
          product_id: it.product_id, quantity: it.quantity, extra_consumables: it.extra_consumables,
        })));
      } catch (e) {
        console.error("consumable re-apply failed", e);
      }
    }

    setBusy(false);
    toast.success("আপডেট হয়েছে");
    onSaved();
  };

  return (
    <Dialog open={!!sale} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>বিক্রয় এডিট</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <CustomerPicker userId={(sale as any).user_id ?? ""} value={customer} onChange={setCustomer} />
          <div>
            <label className="text-xs font-medium">তারিখ</label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <Card className="p-2 space-y-1">
            <p className="text-xs font-semibold mb-1">আইটেম</p>
            <SearchableItemPicker products={products} onAdd={(it) => setItems((c) => {
              if (it.product_id) {
                const idx = c.findIndex((x) => x.product_id === it.product_id);
                if (idx >= 0) return c.map((x, i) => i === idx ? { ...x, quantity: x.quantity + it.quantity } : x);
              }
              return [...c, it];
            })} />
            {loadingItems ? (
              <p className="text-xs text-muted-foreground">লোড হচ্ছে…</p>
            ) : items.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">কোনো আইটেম নেই</p>
            ) : items.map((it, i) => (
              <div key={i} className="flex items-center gap-1 text-sm">
                <Input value={it.product_name} onChange={(e) => updateItem(i, { product_name: e.target.value })} placeholder="পণ্য/সেবা" className="flex-1 h-8" />
                <Input type="number" value={it.quantity} onChange={(e) => updateItem(i, { quantity: Number(e.target.value) || 0 })} className="w-14 h-8" />
                <span>×</span>
                <Input type="number" value={it.unit_price} onChange={(e) => updateItem(i, { unit_price: Number(e.target.value) || 0 })} className="w-20 h-8" />
                <Button size="icon" variant="ghost" onClick={() => removeItem(i)}><X className="h-3 w-3" /></Button>
              </div>
            ))}
          </Card>

          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>সাবটোটাল</span><b>৳{subtotal.toLocaleString("bn-BD")}</b></div>
            <div className="flex justify-between items-center gap-2"><span>ছাড়</span><Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-24 h-8 text-right" /></div>
            <div className="flex justify-between text-base"><span>মোট</span><b>৳{total.toLocaleString("bn-BD")}</b></div>
            <div className="flex justify-between items-center gap-2"><span>পরিশোধিত</span><Input type="number" value={paid} onChange={(e) => setPaid(e.target.value)} className="w-24 h-8 text-right" /></div>
            <div className="flex justify-between"><span>বাকি</span><b className={due > 0 ? "text-rose-600" : "text-emerald-600"}>৳{due.toLocaleString("bn-BD")}</b></div>
            <div className="flex gap-2 pt-1">
              {["cash", "bkash", "nagad", "card"].map((m) => (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`px-3 py-1 rounded-md text-xs ${method === m ? "bg-primary text-primary-foreground" : "border"}`}>{m}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">নোট</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

