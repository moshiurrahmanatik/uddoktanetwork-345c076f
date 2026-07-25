import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, X, ShoppingCart, Printer, Pencil, SlidersHorizontal, PackageOpen, Download, Search, ChevronDown, TrendingUp, Wallet, CircleDollarSign, Receipt, Phone, MapPin, Calendar, Package } from "lucide-react";
import { formatReceiptNo } from "@/lib/utils";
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

type CustomerInfo = { area: string | null; nid: string | null; name: string | null };

type SaleItem = { product_name: string; quantity: number; unit_price: number };

function SalesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [custByPhone, setCustByPhone] = useState<Record<string, CustomerInfo>>({});
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [editing, setEditing] = useState<Sale | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [itemsCache, setItemsCache] = useState<Record<string, SaleItem[]>>({});
  const [itemsLoading, setItemsLoading] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [s, p, c] = await Promise.all([
      supabase.from("shop_sales").select("id,sale_date,customer_name,customer_phone,subtotal,discount,total,paid,due,payment_method,notes").order("created_at", { ascending: false }).limit(100),
      supabase.from("shop_products").select("id,name,sell_price,stock,unit,barcode,kind,category").eq("active", true).order("name"),
      supabase.from("customers").select("name,phone,area,nid").eq("active", true).limit(2000),
    ]);
    setSales((s.data as Sale[]) ?? []);
    setProducts((p.data as Product[]) ?? []);
    const map: Record<string, CustomerInfo> = {};
    ((c.data as { name: string; phone: string | null; area: string | null; nid: string | null }[]) ?? []).forEach((x) => {
      if (x.phone) map[x.phone.trim()] = { area: x.area, nid: x.nid, name: x.name };
    });
    setCustByPhone(map);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const remove = async (id: string) => {
    if (!confirm("এই বিক্রয়টি মুছবেন? স্টক ফেরত যাবে।")) return;
    const { error } = await supabase.from("shop_sales").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  const toggleExpand = async (id: string) => {
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    if (itemsCache[id]) return;
    setItemsLoading(id);
    const { data } = await supabase
      .from("shop_sale_items")
      .select("product_name,quantity,unit_price")
      .eq("sale_id", id);
    setItemsCache((c) => ({ ...c, [id]: (data as SaleItem[]) ?? [] }));
    setItemsLoading(null);
  };

  const printExisting = async (s: Sale) => {
    const { data, error } = await supabase
      .from("shop_sale_items")
      .select("product_name,quantity,unit_price")
      .eq("sale_id", s.id);
    if (error) return toast.error(error.message);
    const items = (data ?? []) as SaleItem[];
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
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [method, setMethod] = useState<"all" | "cash" | "bkash" | "nagad" | "card">("all");
  const [area, setArea] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"new" | "old" | "high" | "low">("new");
  const [showFilters, setShowFilters] = useState(false);
  const [pageSize, setPageSize] = useState(20);

  const enriched = useMemo(() => sales.map((s) => {
    const info = s.customer_phone ? custByPhone[s.customer_phone.trim()] : undefined;
    return { ...s, _area: info?.area ?? null, _nid: info?.nid ?? null };
  }), [sales, custByPhone]);

  const baseList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((s) => {
      if (q) {
        const receiptNo = formatReceiptNo(s.id);
        const hit = (s.customer_name ?? "").toLowerCase().includes(q)
          || (s.customer_phone ?? "").toLowerCase().includes(q)
          || (s._nid ?? "").toLowerCase().includes(q)
          || receiptNo.includes(q)
          || s.sale_date.includes(q);
        if (!hit) return false;
      }
      if (fromDate && s.sale_date < fromDate) return false;
      if (toDate && s.sale_date > toDate) return false;
      return true;
    });
  }, [enriched, query, fromDate, toDate]);

  const filtered = useMemo(() => {
    const list = baseList.filter((s) => {
      if (method !== "all" && (s.payment_method ?? "") !== method) return false;
      if (area !== "all" && (s._area ?? "—") !== area) return false;
      return true;
    });
    list.sort((a, b) => {
      if (sortBy === "new") return b.sale_date.localeCompare(a.sale_date);
      if (sortBy === "old") return a.sale_date.localeCompare(b.sale_date);
      if (sortBy === "high") return Number(b.total) - Number(a.total);
      return Number(a.total) - Number(b.total);
    });
    return list;
  }, [baseList, method, area, sortBy]);

  const methodCounts = useMemo(() => {
    const c: Record<string, number> = { all: baseList.length, cash: 0, bkash: 0, nagad: 0, card: 0 };
    baseList.forEach((s) => {
      const m = s.payment_method ?? "";
      if (m in c) c[m]++;
    });
    return c;
  }, [baseList]);

  const areaCounts = useMemo(() => {
    const c: Record<string, number> = { all: baseList.length };
    baseList.forEach((s) => {
      const a = s._area || "—";
      c[a] = (c[a] ?? 0) + 1;
    });
    return c;
  }, [baseList]);
  const areaChips = useMemo(() =>
    Object.entries(areaCounts).filter(([k]) => k !== "all").sort((a, b) => b[1] - a[1]).slice(0, 12),
    [areaCounts]);

  const totals = useMemo(() => filtered.reduce(
    (a, s) => ({ total: a.total + Number(s.total), paid: a.paid + Number(s.paid), due: a.due + Number(s.due) }),
    { total: 0, paid: 0, due: 0 },
  ), [filtered]);

  const visible = filtered.slice(0, pageSize);
  useEffect(() => { setPageSize(20); }, [query, fromDate, toDate, method, area, sortBy]);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setPageSize((n) => Math.min(n + 20, filtered.length));
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [filtered.length, visible.length]);

  const activeFilterCount = (fromDate ? 1 : 0) + (toDate ? 1 : 0) + (method !== "all" ? 1 : 0) + (area !== "all" ? 1 : 0) + (sortBy !== "new" ? 1 : 0);
  const clearFilters = () => { setFromDate(""); setToDate(""); setMethod("all"); setArea("all"); setSortBy("new"); };

  const exportCsv = () => {
    if (filtered.length === 0) return toast.error("এক্সপোর্ট করার মতো ডেটা নেই");
    const headers = ["রসিদ নং", "তারিখ", "গ্রাহক", "ফোন", "এন আই ডি", "এলাকা", "সাবটোটাল", "ছাড়", "মোট", "পরিশোধিত", "বাকি", "পেমেন্ট"];
    const esc = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = filtered.map((s) => [
      formatReceiptNo(s.id), s.sale_date, s.customer_name ?? "", s.customer_phone ?? "",
      s._nid ?? "", s._area ?? "", s.subtotal, s.discount, s.total, s.paid, s.due, s.payment_method ?? "",
    ].map(esc).join(","));
    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success(`${filtered.length}টি রেকর্ড এক্সপোর্ট হয়েছে`);
  };

  const methodLabel = (m: string | null) => {
    if (!m) return "—";
    return ({ cash: "নগদ", bkash: "বিকাশ", nagad: "নগদ (মোবাইল)", card: "কার্ড" } as Record<string, string>)[m] ?? m;
  };
  const methodStyle = (m: string | null) => {
    switch (m) {
      case "bkash": return "bg-pink-500/10 text-pink-600 border-pink-500/20";
      case "nagad": return "bg-orange-500/10 text-orange-600 border-orange-500/20";
      case "card": return "bg-blue-500/10 text-blue-600 border-blue-500/20";
      case "cash": return "bg-emerald-500/10 text-emerald-600 border-emerald-500/20";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };
  const avatarColor = (name: string) => {
    const colors = [
      "from-emerald-500 to-teal-500", "from-blue-500 to-indigo-500",
      "from-purple-500 to-pink-500", "from-orange-500 to-red-500",
      "from-cyan-500 to-blue-500", "from-amber-500 to-orange-500",
    ];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
    return colors[Math.abs(h) % colors.length];
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-emerald-500/15 via-teal-500/10 to-cyan-500/10 p-4 sm:p-5">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
                <ShoppingCart className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="text-lg font-bold sm:text-xl">বেচাকেনা</h1>
                <p className="text-[11px] text-muted-foreground">{filtered.length.toLocaleString("bn-BD")}টি রসিদ · {sales.length.toLocaleString("bn-BD")} মোট</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={exportCsv} className="h-8 rounded-full px-3 text-xs backdrop-blur">
              <Download className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="h-8 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-3 text-xs text-white shadow-md hover:opacity-90">
                  <Plus className="h-3.5 w-3.5 mr-1" /> নতুন বিক্রি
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
        </div>

        {/* KPI cards */}
        <div className="relative mt-4 grid grid-cols-3 gap-2">
          <KpiCard icon={<TrendingUp className="h-3.5 w-3.5" />} label="মোট বিক্রয়" value={`৳${totals.total.toLocaleString("bn-BD")}`} tone="emerald" />
          <KpiCard icon={<Wallet className="h-3.5 w-3.5" />} label="পরিশোধিত" value={`৳${totals.paid.toLocaleString("bn-BD")}`} tone="teal" />
          <KpiCard icon={<CircleDollarSign className="h-3.5 w-3.5" />} label="বাকি" value={`৳${totals.due.toLocaleString("bn-BD")}`} tone={totals.due > 0 ? "rose" : "muted"} />
        </div>
      </div>

      {/* Search + filter toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="রসিদ নং / নাম / এন আই ডি / ফোন"
            className="h-10 rounded-full border-border/60 bg-card/60 pl-9 text-sm shadow-sm"
          />
          {query && (
            <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <Button type="button" size="sm" variant="outline"
          onClick={() => setShowFilters((v) => !v)}
          className="h-10 shrink-0 rounded-full px-3 text-xs">
          <SlidersHorizontal className="h-3.5 w-3.5 sm:mr-1" />
          <span className="hidden sm:inline">ফিল্টার</span>
          {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{activeFilterCount}</span>}
        </Button>
      </div>

      {showFilters && (
        <div className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-3 animate-in fade-in slide-in-from-top-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-muted-foreground">থেকে</label>
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">পর্যন্ত</label>
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 text-xs" />
            </div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground mb-1">পেমেন্ট</div>
            <div className="flex flex-wrap gap-1">
              {(["all", "cash", "bkash", "nagad", "card"] as const).map((m) => {
                const n = methodCounts[m] ?? 0;
                const active = method === m;
                return (
                  <button key={m} type="button" onClick={() => setMethod(m)} disabled={!active && n === 0}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition disabled:opacity-40 ${active ? "border-primary bg-primary text-primary-foreground" : "border-border/60 hover:bg-muted"}`}>
                    {m === "all" ? "সব" : methodLabel(m)}
                    <span className={`ml-1 rounded-full px-1.5 py-0 text-[9px] ${active ? "bg-primary-foreground/20" : "bg-muted-foreground/15"}`}>{n}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {areaChips.length > 0 && (
            <div>
              <div className="text-[10px] text-muted-foreground mb-1">এলাকা</div>
              <div className="flex flex-wrap gap-1">
                <button type="button" onClick={() => setArea("all")}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition ${area === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border/60 hover:bg-muted"}`}>
                  সব <span className={`ml-1 rounded-full px-1.5 text-[9px] ${area === "all" ? "bg-primary-foreground/20" : "bg-muted-foreground/15"}`}>{areaCounts.all}</span>
                </button>
                {areaChips.map(([a, n]) => {
                  const active = area === a;
                  return (
                    <button key={a} type="button" onClick={() => setArea(a)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition ${active ? "border-primary bg-primary text-primary-foreground" : "border-border/60 hover:bg-muted"}`}>
                      {a} <span className={`ml-1 rounded-full px-1.5 text-[9px] ${active ? "bg-primary-foreground/20" : "bg-muted-foreground/15"}`}>{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div>
            <div className="text-[10px] text-muted-foreground mb-1">সাজান</div>
            <div className="flex flex-wrap gap-1">
              {([
                { k: "new", l: "সর্বশেষ" }, { k: "old", l: "পুরনো" },
                { k: "high", l: "দাম ↑" }, { k: "low", l: "দাম ↓" },
              ] as const).map(({ k, l }) => (
                <button key={k} type="button" onClick={() => setSortBy(k)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition ${sortBy === k ? "border-primary bg-primary text-primary-foreground" : "border-border/60 hover:bg-muted"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          {activeFilterCount > 0 && (
            <button onClick={clearFilters} className="text-[11px] text-primary underline-offset-2 hover:underline">ফিল্টার রিসেট</button>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/40 bg-card/30 p-3">
              <div className="h-11 w-11 shrink-0 animate-pulse rounded-xl bg-muted/60" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/2 animate-pulse rounded bg-muted/60" />
                <div className="h-2.5 w-1/3 animate-pulse rounded bg-muted/40" />
              </div>
              <div className="h-5 w-20 animate-pulse rounded bg-muted/60" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border/60 bg-card/30 px-4 py-14 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-600">
            <PackageOpen className="h-8 w-8" />
          </div>
          <div>
            <p className="text-sm font-semibold">{sales.length === 0 ? "এখনো কোনো বিক্রয় নেই" : "ফিল্টারে কিছু মেলেনি"}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {sales.length === 0 ? "নতুন বিক্রয় যোগ করে শুরু করুন।" : "অন্য তারিখ/পেমেন্ট দিয়ে আবার চেষ্টা করুন।"}
            </p>
          </div>
          {sales.length === 0 ? (
            <Button size="sm" onClick={() => setOpen(true)} className="h-8 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-4 text-xs text-white">
              <Plus className="h-3.5 w-3.5 mr-1" /> নতুন বিক্রি
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={clearFilters} className="h-8 rounded-full px-4 text-xs">ফিল্টার রিসেট</Button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {visible.map((s) => {
              const due = Number(s.due);
              const name = s.customer_name || "ক্যাশ গ্রাহক";
              const initial = name.trim().charAt(0) || "গ";
              const isOpen = expanded === s.id;
              const items = itemsCache[s.id];
              return (
                <div key={s.id} className={`overflow-hidden rounded-2xl border bg-card/40 shadow-sm transition-all ${isOpen ? "border-primary/40 ring-1 ring-primary/20" : "border-border/60 hover:border-border hover:shadow-md"}`}>
                  <button
                    type="button"
                    onClick={() => toggleExpand(s.id)}
                    className="flex w-full items-center gap-3 p-3 text-left"
                  >
                    <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${avatarColor(name)} text-white font-bold text-sm shadow-sm`}>
                      {initial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold leading-tight">{name}</p>
                        {due > 0 && <span className="rounded-full bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-bold text-rose-600 border border-rose-500/20">বাকি ৳{due.toLocaleString("bn-BD")}</span>}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                        <span className="flex items-center gap-0.5"><Calendar className="h-2.5 w-2.5" />{s.sale_date}</span>
                        {s.customer_phone && <span className="flex items-center gap-0.5"><Phone className="h-2.5 w-2.5" />{s.customer_phone}</span>}
                        {s._area && <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" />{s._area}</span>}
                      </div>
                      {s.payment_method && (
                        <span className={`mt-1 inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9px] font-medium ${methodStyle(s.payment_method)}`}>
                          {methodLabel(s.payment_method)}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-base font-bold leading-tight">৳{Number(s.total).toLocaleString("bn-BD")}</div>
                      <div className="text-[10px] text-emerald-600">পরিশোধিত ৳{Number(s.paid).toLocaleString("bn-BD")}</div>
                    </div>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>

                  {isOpen && (
                    <div className="border-t border-border/50 bg-muted/20 p-3 animate-in fade-in slide-in-from-top-1">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                        <Package className="h-3 w-3" /> ক্রয়কৃত আইটেম
                      </div>
                      {itemsLoading === s.id ? (
                        <p className="py-2 text-center text-xs text-muted-foreground">লোড হচ্ছে…</p>
                      ) : !items || items.length === 0 ? (
                        <p className="py-2 text-center text-xs text-muted-foreground">কোনো আইটেম নেই</p>
                      ) : (
                        <div className="space-y-1">
                          {items.map((it, idx) => (
                            <div key={idx} className="flex items-center gap-2 rounded-lg bg-card/60 p-2 text-xs">
                              <div className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">
                                {(idx + 1).toLocaleString("bn-BD")}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium">{it.product_name}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  {Number(it.quantity).toLocaleString("bn-BD")} × ৳{Number(it.unit_price).toLocaleString("bn-BD")}
                                </p>
                              </div>
                              <div className="shrink-0 text-sm font-bold">
                                ৳{(Number(it.quantity) * Number(it.unit_price)).toLocaleString("bn-BD")}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/50 pt-2 text-center text-[10px]">
                        <div>
                          <div className="text-muted-foreground">সাবটোটাল</div>
                          <div className="font-semibold">৳{Number(s.subtotal).toLocaleString("bn-BD")}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">ছাড়</div>
                          <div className="font-semibold">৳{Number(s.discount).toLocaleString("bn-BD")}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">রসিদ</div>
                          <div className="font-semibold"><Receipt className="mr-0.5 inline h-2.5 w-2.5" />{formatReceiptNo(s.id)}</div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); printExisting(s); }} className="h-8 rounded-full px-3 text-xs">
                          <Printer className="h-3 w-3 mr-1" /> প্রিন্ট
                        </Button>
                        <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setEditing(s); }} className="h-8 rounded-full px-3 text-xs">
                          <Pencil className="h-3 w-3 mr-1" /> এডিট
                        </Button>
                        <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); remove(s.id); }} className="h-8 rounded-full px-3 text-xs text-rose-600 hover:text-rose-700">
                          <Trash2 className="h-3 w-3 mr-1" /> মুছুন
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {visible.length < filtered.length && (
            <div ref={sentinelRef} className="py-3 text-center text-[11px] text-muted-foreground">
              আরও লোড হচ্ছে… ({visible.length}/{filtered.length})
            </div>
          )}
        </>
      )}
      <SaleReceiptDialog open={receiptOpen} onOpenChange={setReceiptOpen} data={receiptData} />
      <EditSaleDialog
        sale={editing}
        products={products}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); setItemsCache((c) => { const n = { ...c }; if (editing) delete n[editing.id]; return n; }); }}
      />
    </div>
  );
}

function KpiCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "emerald" | "teal" | "rose" | "muted" }) {
  const toneMap: Record<string, string> = {
    emerald: "from-emerald-500/20 to-emerald-500/5 text-emerald-700 dark:text-emerald-300",
    teal: "from-teal-500/20 to-teal-500/5 text-teal-700 dark:text-teal-300",
    rose: "from-rose-500/20 to-rose-500/5 text-rose-700 dark:text-rose-300",
    muted: "from-muted to-transparent text-muted-foreground",
  };
  return (
    <div className={`rounded-xl border border-border/50 bg-gradient-to-br ${toneMap[tone]} p-2.5 backdrop-blur-sm`}>
      <div className="flex items-center gap-1 text-[10px] font-medium opacity-80">
        {icon}<span>{label}</span>
      </div>
      <div className="mt-1 text-sm font-bold sm:text-base">{value}</div>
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

