import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, X, ShoppingCart, Printer, Pencil, Search, TrendingUp, Wallet, AlertCircle, Receipt, Phone, Calendar } from "lucide-react";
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
  const [filter, setFilter] = useState<"all" | "due" | "paid">("all");

  const filtered = sales.filter((s) => {
    if (filter === "due" && Number(s.due) <= 0) return false;
    if (filter === "paid" && Number(s.due) > 0) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (s.customer_name ?? "").toLowerCase().includes(q)
      || (s.customer_phone ?? "").toLowerCase().includes(q);
  });

  const stats = sales.reduce(
    (a, s) => ({
      total: a.total + Number(s.total),
      paid: a.paid + Number(s.paid),
      due: a.due + Number(s.due),
    }),
    { total: 0, paid: 0, due: 0 },
  );

  const fmt = (n: number) => `৳${n.toLocaleString("bn-BD")}`;
  const methodEmoji: Record<string, string> = { cash: "💵", bkash: "📱", nagad: "📲", card: "💳" };

  return (
    <div className="space-y-5">
      {/* Hero header with gradient */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent p-5 sm:p-6">
        <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">বেচাকেনা</h1>
              <p className="text-xs text-muted-foreground sm:text-sm">মোট {sales.length.toLocaleString("bn-BD")} টি বিক্রয় রেকর্ড</p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/30 hover:opacity-90">
                <Plus className="h-4 w-4 mr-1" /> নতুন বিক্রি
              </Button>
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

        {/* Stats */}
        <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-3">
          <StatChip icon={<TrendingUp className="h-4 w-4" />} label="মোট বিক্রি" value={fmt(stats.total)} tone="emerald" />
          <StatChip icon={<Wallet className="h-4 w-4" />} label="পরিশোধিত" value={fmt(stats.paid)} tone="sky" />
          <StatChip icon={<AlertCircle className="h-4 w-4" />} label="বকেয়া" value={fmt(stats.due)} tone="rose" />
        </div>
      </div>

      {/* Search + filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="গ্রাহক/ফোন দিয়ে খুঁজুন" className="pl-9 h-10 rounded-xl" />
        </div>
        <div className="inline-flex rounded-xl border border-border bg-muted/30 p-1">
          {([["all", "সব"], ["due", "বাকি"], ["paid", "পরিশোধিত"]] as const).map(([k, lbl]) => (
            <button key={k} onClick={() => setFilter(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${filter === k ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-2">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 rounded-2xl bg-muted/40 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <Receipt className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">কোনো বিক্রয় পাওয়া যায়নি।</p>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((s) => {
            const hasDue = Number(s.due) > 0;
            return (
              <Card key={s.id} className="group relative overflow-hidden rounded-2xl border-border/60 p-0 transition-all hover:shadow-lg hover:-translate-y-0.5">
                <div className={`absolute left-0 top-0 h-full w-1 ${hasDue ? "bg-rose-500" : "bg-emerald-500"}`} />
                <div className="flex items-start gap-3 p-4 pl-5">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 dark:from-emerald-900/40 dark:to-teal-900/40 dark:text-emerald-300 font-bold">
                    {(s.customer_name || "ক")[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold truncate">{s.customer_name || "ক্যাশ গ্রাহক"}</p>
                      <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{fmt(Number(s.total))}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                      {s.customer_phone && <span className="inline-flex items-center gap-0.5"><Phone className="h-3 w-3" />{s.customer_phone}</span>}
                      <span className="inline-flex items-center gap-0.5"><Calendar className="h-3 w-3" />{s.sale_date}</span>
                      {s.payment_method && <span>{methodEmoji[s.payment_method] ?? "•"} {s.payment_method}</span>}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">পরিশোধিত {fmt(Number(s.paid))}</span>
                        {hasDue && <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-rose-700 dark:text-rose-300">বাকি {fmt(Number(s.due))}</span>}
                      </div>
                      <div className="flex items-center gap-0.5 opacity-70 transition group-hover:opacity-100">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => printExisting(s)} title="প্রিন্ট"><Printer className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditing(s)} title="এডিট"><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => remove(s.id)} title="মুছুন"><Trash2 className="h-3.5 w-3.5 text-rose-500" /></Button>
                      </div>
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

function StatChip({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "emerald" | "sky" | "rose" }) {
  const tones = {
    emerald: "from-emerald-500/15 to-emerald-500/5 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    sky: "from-sky-500/15 to-sky-500/5 text-sky-700 dark:text-sky-300 border-sky-500/20",
    rose: "from-rose-500/15 to-rose-500/5 text-rose-700 dark:text-rose-300 border-rose-500/20",
  } as const;
  return (
    <div className={`rounded-xl border bg-gradient-to-br ${tones[tone]} p-2.5 sm:p-3`}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium opacity-80">{icon}<span className="truncate">{label}</span></div>
      <div className="mt-0.5 text-sm font-extrabold sm:text-base">{value}</div>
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

