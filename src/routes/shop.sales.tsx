import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, X, ShoppingCart, Printer, Pencil, Search, TrendingUp, Wallet, Receipt, Phone, Calendar, CreditCard } from "lucide-react";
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
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "due" | "paid">("all");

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

  const stats = useMemo(() => {
    const total = sales.reduce((a, b) => a + Number(b.total || 0), 0);
    const paid = sales.reduce((a, b) => a + Number(b.paid || 0), 0);
    const due = sales.reduce((a, b) => a + Number(b.due || 0), 0);
    return { total, paid, due };
  }, [sales]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return sales.filter((s) => {
      if (filter === "due" && Number(s.due) <= 0) return false;
      if (filter === "paid" && Number(s.due) > 0) return false;
      if (!t) return true;
      return (
        (s.customer_name ?? "").toLowerCase().includes(t) ||
        (s.customer_phone ?? "").toLowerCase().includes(t) ||
        s.sale_date.includes(t)
      );
    });
  }, [sales, q, filter]);

  return (
    <div className="space-y-5">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/15 via-emerald-500/10 to-transparent p-5">
        <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-primary to-emerald-500 text-primary-foreground shadow-lg">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">বেচাকেনা</h1>
              <p className="text-xs text-muted-foreground">মোট {sales.length} টি বিক্রয় • সর্বশেষ ১০০টি</p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="shadow-md"><Plus className="h-4 w-4 mr-1" /> নতুন বিক্রি</Button>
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
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="p-3 border-l-4 border-l-primary">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><TrendingUp className="h-3.5 w-3.5" /> মোট বিক্রি</div>
          <p className="mt-1 text-lg sm:text-xl font-extrabold">৳{stats.total.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3 border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> পরিশোধিত</div>
          <p className="mt-1 text-lg sm:text-xl font-extrabold text-emerald-600">৳{stats.paid.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3 border-l-4 border-l-rose-500">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Receipt className="h-3.5 w-3.5" /> বাকি</div>
          <p className="mt-1 text-lg sm:text-xl font-extrabold text-rose-600">৳{stats.due.toLocaleString("bn-BD")}</p>
        </Card>
      </div>

      {/* Search + filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="গ্রাহক, ফোন, তারিখ…" className="pl-9" />
        </div>
        <div className="flex rounded-md border p-0.5 text-xs">
          {([["all","সব"],["due","বাকি"],["paid","পরিশোধিত"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded transition ${filter === k ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1,2,3].map((i) => <Card key={i} className="h-24 animate-pulse bg-muted/40" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <ShoppingCart className="h-10 w-10 mx-auto text-muted-foreground/40" />
          <p className="mt-2 text-sm text-muted-foreground">কোনো বিক্রয় পাওয়া যায়নি।</p>
        </Card>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {filtered.map((s) => {
            const isDue = Number(s.due) > 0;
            return (
              <Card key={s.id} className="group relative overflow-hidden p-0 transition hover:shadow-md hover:-translate-y-0.5">
                <div className={`absolute left-0 top-0 h-full w-1 ${isDue ? "bg-rose-500" : "bg-emerald-500"}`} />
                <div className="p-3 pl-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className={`grid h-8 w-8 place-items-center rounded-lg ${isDue ? "bg-rose-500/10 text-rose-600" : "bg-emerald-500/10 text-emerald-600"}`}>
                          <ShoppingCart className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{s.customer_name || "ক্যাশ গ্রাহক"}</p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                            {s.customer_phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{s.customer_phone}</span>}
                            <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{s.sale_date}</span>
                            {s.payment_method && <span className="flex items-center gap-1"><CreditCard className="h-3 w-3" />{s.payment_method}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-md bg-muted/50 px-2 py-1.5">
                          <div className="text-[10px] text-muted-foreground">মোট</div>
                          <div className="text-sm font-bold">৳{Number(s.total).toLocaleString("bn-BD")}</div>
                        </div>
                        <div className="rounded-md bg-emerald-500/10 px-2 py-1.5">
                          <div className="text-[10px] text-emerald-700/70 dark:text-emerald-300/70">পরিশোধ</div>
                          <div className="text-sm font-bold text-emerald-600">৳{Number(s.paid).toLocaleString("bn-BD")}</div>
                        </div>
                        <div className={`rounded-md px-2 py-1.5 ${isDue ? "bg-rose-500/10" : "bg-muted/50"}`}>
                          <div className={`text-[10px] ${isDue ? "text-rose-700/70 dark:text-rose-300/70" : "text-muted-foreground"}`}>বাকি</div>
                          <div className={`text-sm font-bold ${isDue ? "text-rose-600" : ""}`}>৳{Number(s.due).toLocaleString("bn-BD")}</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-0.5 opacity-60 transition group-hover:opacity-100">
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => printExisting(s)} title="রসিদ প্রিন্ট">
                        <Printer className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(s)} title="এডিট">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(s.id)} title="মুছুন">
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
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

