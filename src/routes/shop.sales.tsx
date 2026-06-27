import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, X, ShoppingCart, Printer, Pencil, Search, TrendingUp, Wallet, AlertCircle, Receipt, User, Phone, Calendar } from "lucide-react";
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
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "today" | "due">("all");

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

  const today = new Date().toISOString().slice(0, 10);
  const stats = {
    count: sales.length,
    total: sales.reduce((a, b) => a + Number(b.total), 0),
    paid: sales.reduce((a, b) => a + Number(b.paid), 0),
    due: sales.reduce((a, b) => a + Number(b.due), 0),
    todayTotal: sales.filter((s) => s.sale_date === today).reduce((a, b) => a + Number(b.total), 0),
    todayCount: sales.filter((s) => s.sale_date === today).length,
  };

  const filtered = sales.filter((s) => {
    if (filter === "today" && s.sale_date !== today) return false;
    if (filter === "due" && Number(s.due) <= 0) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (s.customer_name ?? "").toLowerCase().includes(q)
      || (s.customer_phone ?? "").toLowerCase().includes(q);
  });

  const methodBadge = (m: string | null) => {
    const map: Record<string, string> = {
      cash: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
      bkash: "bg-pink-500/10 text-pink-600 border-pink-500/20",
      nagad: "bg-orange-500/10 text-orange-600 border-orange-500/20",
      card: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    };
    return map[m ?? "cash"] ?? "bg-muted text-foreground border-border";
  };

  return (
    <div className="space-y-5">
      {/* Hero header */}
      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-elegant">
              <Receipt className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">দোকান</p>
              <h1 className="text-2xl font-bold leading-tight">বেচাকেনা</h1>
              <p className="text-xs text-muted-foreground">{sales.length.toLocaleString("bn-BD")} টি রসিদ · আজ {stats.todayCount.toLocaleString("bn-BD")} টি</p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="shadow-elegant"><Plus className="h-4 w-4 mr-1" /> নতুন বিক্রি</Button>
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
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard icon={TrendingUp} label="আজকের বিক্রয়" value={`৳${stats.todayTotal.toLocaleString("bn-BD")}`} tone="primary" />
        <StatCard icon={Receipt} label="মোট বিক্রয়" value={`৳${stats.total.toLocaleString("bn-BD")}`} tone="indigo" />
        <StatCard icon={Wallet} label="পরিশোধিত" value={`৳${stats.paid.toLocaleString("bn-BD")}`} tone="emerald" />
        <StatCard icon={AlertCircle} label="মোট বাকি" value={`৳${stats.due.toLocaleString("bn-BD")}`} tone="rose" />
      </div>

      {/* Search + filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="নাম বা ফোন দিয়ে খুঁজুন…" className="pl-9 h-10" />
        </div>
        <div className="flex rounded-lg border bg-card p-1">
          {([
            { k: "all", l: "সব" },
            { k: "today", l: "আজ" },
            { k: "due", l: "বাকি" },
          ] as const).map((t) => (
            <button key={t.k} onClick={() => setFilter(t.k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${filter === t.k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {t.l}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => <div key={i} className="h-20 rounded-xl bg-muted/40 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <ShoppingCart className="h-10 w-10 mx-auto text-muted-foreground/40 mb-2" />
          <p className="text-sm text-muted-foreground">{query || filter !== "all" ? "কোনো মিল পাওয়া যায়নি" : "এখনো কোনো বিক্রয় নেই — নতুন বিক্রি দিয়ে শুরু করুন"}</p>
        </Card>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {filtered.map((s) => (
            <Card key={s.id} className="group relative overflow-hidden p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elegant">
              <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-primary to-primary/30" />
              <div className="flex items-start justify-between gap-2 pl-2">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate text-sm">{s.customer_name || "ক্যাশ গ্রাহক"}</p>
                      {s.customer_phone && (
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {s.customer_phone}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-0.5">
                      <Calendar className="h-3 w-3" /> {s.sale_date}
                    </span>
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 font-semibold uppercase ${methodBadge(s.payment_method)}`}>
                      {s.payment_method ?? "cash"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs pt-0.5">
                    <span>মোট: <b className="text-foreground">৳{Number(s.total).toLocaleString("bn-BD")}</b></span>
                    <span className="text-emerald-600">দেয়া: ৳{Number(s.paid).toLocaleString("bn-BD")}</span>
                    {Number(s.due) > 0 && <span className="text-rose-600 font-semibold">বাকি: ৳{Number(s.due).toLocaleString("bn-BD")}</span>}
                  </div>
                </div>
                <div className="flex flex-col gap-0.5 opacity-70 group-hover:opacity-100 transition">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => printExisting(s)} title="রসিদ প্রিন্ট">
                    <Printer className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(s)} title="এডিট">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(s.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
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

function StatCard({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone: "primary" | "emerald" | "rose" | "indigo" }) {
  const tones: Record<string, string> = {
    primary: "from-primary/15 to-primary/5 text-primary",
    emerald: "from-emerald-500/15 to-emerald-500/5 text-emerald-600",
    rose: "from-rose-500/15 to-rose-500/5 text-rose-600",
    indigo: "from-indigo-500/15 to-indigo-500/5 text-indigo-600",
  };
  return (
    <Card className={`relative overflow-hidden border-0 bg-gradient-to-br ${tones[tone]} p-3`}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 opacity-70" />
      </div>
      <p className="mt-1.5 text-lg font-bold tabular-nums text-foreground">{value}</p>
    </Card>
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

