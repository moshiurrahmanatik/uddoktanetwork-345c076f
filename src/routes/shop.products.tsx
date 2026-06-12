import { createFileRoute } from "@tanstack/react-router";
import { AccountGate } from "@/components/AccountGate";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Pencil, Trash2, AlertTriangle, Search, ScanLine, Sparkles, Wrench, Package } from "lucide-react";
import { toast } from "sonner";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { BarcodeScanner } from "@/components/BarcodeScanner";

export const Route = createFileRoute("/shop/products")({
  head: () => ({ meta: [{ title: "পণ্য ও সেবা — দোকান" }] }),
  component: () => (<AccountGate allow="shop"><ProductsPage /></AccountGate>),
});

type Kind = "product" | "service";

type Product = {
  id: string;
  name: string;
  category: string | null;
  unit: string | null;
  cost_price: number;
  sell_price: number;
  stock: number;
  min_stock: number;
  active: boolean;
  barcode: string | null;
  kind: Kind;
  consumable_id: string | null;
  consumable_qty_per_unit: number;
};

type ConsumableOpt = { id: string; name: string; unit: string; output_unit: string | null };

// Common computer-shop services that owners can seed in one click
const COMMON_SERVICES: { name: string; category: string; unit: string; sell_price: number }[] = [
  { name: "ফটোকপি (সাদাকালো)", category: "ফটোকপি", unit: "পৃষ্ঠা", sell_price: 2 },
  { name: "ফটোকপি (রঙিন)", category: "ফটোকপি", unit: "পৃষ্ঠা", sell_price: 10 },
  { name: "প্রিন্ট (সাদাকালো)", category: "প্রিন্ট", unit: "পৃষ্ঠা", sell_price: 3 },
  { name: "প্রিন্ট (রঙিন)", category: "প্রিন্ট", unit: "পৃষ্ঠা", sell_price: 15 },
  { name: "স্ক্যান", category: "স্ক্যান", unit: "পৃষ্ঠা", sell_price: 5 },
  { name: "ল্যামিনেশন A4", category: "ল্যামিনেশন", unit: "টি", sell_price: 30 },
  { name: "ল্যামিনেশন NID/কার্ড", category: "ল্যামিনেশন", unit: "টি", sell_price: 20 },
  { name: "ছবি প্রিন্ট (পাসপোর্ট)", category: "ছবি", unit: "কপি", sell_price: 30 },
  { name: "টাইপিং / কম্পোজ", category: "টাইপিং", unit: "পৃষ্ঠা", sell_price: 30 },
  { name: "অনলাইন NID আবেদন", category: "অনলাইন সেবা", unit: "টি", sell_price: 100 },
  { name: "জন্ম নিবন্ধন আবেদন", category: "অনলাইন সেবা", unit: "টি", sell_price: 100 },
  { name: "পাসপোর্ট আবেদন", category: "অনলাইন সেবা", unit: "টি", sell_price: 200 },
  { name: "ট্রেড লাইসেন্স আবেদন", category: "অনলাইন সেবা", unit: "টি", sell_price: 150 },
  { name: "চাকরির আবেদন", category: "অনলাইন সেবা", unit: "টি", sell_price: 50 },
  { name: "ফর্ম পূরণ", category: "অনলাইন সেবা", unit: "টি", sell_price: 30 },
  { name: "বিকাশ ক্যাশ-আউট", category: "মোবাইল ব্যাংকিং", unit: "টি", sell_price: 0 },
  { name: "নগদ ক্যাশ-আউট", category: "মোবাইল ব্যাংকিং", unit: "টি", sell_price: 0 },
  { name: "মোবাইল রিচার্জ", category: "মোবাইল ব্যাংকিং", unit: "টি", sell_price: 0 },
  { name: "ইমেইল / ডাউনলোড", category: "অনলাইন সেবা", unit: "টি", sell_price: 20 },
  { name: "বায়োডাটা / সিভি", category: "টাইপিং", unit: "টি", sell_price: 100 },
];

function ProductsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [consumables, setConsumables] = useState<ConsumableOpt[]>([]);
  const [query, setQuery] = usePersistentState("shop.products.q", "");
  const [tab, setTab] = usePersistentState<Kind>("shop.products.tab", "service");
  const [showProducts, setShowProducts] = usePersistentState<boolean>("shop.products.showProducts", false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [{ data }, { data: cd }] = await Promise.all([
      supabase.from("shop_products").select("*").order("name"),
      supabase.from("shop_consumables").select("id,name,unit,output_unit").order("name"),
    ]);
    setItems((data as Product[]) ?? []);
    setConsumables((cd as ConsumableOpt[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);
  useEffect(() => { if (!showProducts && tab === "product") setTab("service"); }, [showProducts, tab, setTab]);

  const seedServices = async () => {
    if (!user) return;
    if (!confirm(`${COMMON_SERVICES.length}টি কমন সেবা যোগ করবেন? (ইতিমধ্যে থাকা একই নামের সেবা স্কিপ করা হবে)`)) return;
    const existingNames = new Set(items.filter((i) => i.kind === "service").map((i) => i.name));
    const toInsert = COMMON_SERVICES.filter((s) => !existingNames.has(s.name)).map((s) => ({
      user_id: user.id,
      name: s.name,
      category: s.category,
      unit: s.unit,
      cost_price: 0,
      sell_price: s.sell_price,
      stock: 0,
      min_stock: 0,
      kind: "service" as const,
    }));
    if (toInsert.length === 0) return toast.info("সব সেবা ইতিমধ্যে আছে");
    const { error } = await supabase.from("shop_products").insert(toInsert);
    if (error) return toast.error(error.message);
    toast.success(`${toInsert.length}টি সেবা যোগ হয়েছে`);
    load();
  };

  const filtered = items.filter((p) => {
    if ((p.kind ?? "product") !== tab) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.category ?? "").toLowerCase().includes(q) || (p.barcode ?? "").toLowerCase().includes(q);
  });

  const productCount = items.filter((i) => (i.kind ?? "product") === "product").length;
  const serviceCount = items.filter((i) => i.kind === "service").length;

  const remove = async (id: string) => {
    if (!confirm("মুছে ফেলবেন?")) return;
    const { error } = await supabase.from("shop_products").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{showProducts ? "পণ্য ও সেবা" : "সেবা"}</h1>
          <p className="text-sm text-muted-foreground">
            {serviceCount} সেবা{showProducts ? ` · ${productCount} পণ্য` : ""}
          </p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing(null)}><Plus className="h-4 w-4 mr-1" /> নতুন</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "সম্পাদনা" : tab === "service" ? "নতুন সেবা" : "নতুন পণ্য"}</DialogTitle></DialogHeader>
            <ProductForm
              userId={user?.id ?? ""}
              initial={editing}
              defaultKind={tab}
              allowProduct={showProducts}
              consumables={consumables}
              onSaved={() => { setOpen(false); setEditing(null); load(); }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Package className="h-3.5 w-3.5" />
          <span>কাগজ/কলম/পেনড্রাইভের মতো পণ্যও বিক্রি করেন?</span>
        </div>
        <Button
          size="sm"
          variant={showProducts ? "secondary" : "outline"}
          onClick={() => setShowProducts(!showProducts)}
        >
          {showProducts ? "পণ্য লুকান" : "পণ্য চালু করুন"}
        </Button>
      </div>

      {showProducts && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as Kind)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="service"><Wrench className="h-4 w-4 mr-1" /> সেবা ({serviceCount})</TabsTrigger>
            <TabsTrigger value="product"><Package className="h-4 w-4 mr-1" /> পণ্য ({productCount})</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {tab === "service" && serviceCount === 0 && (
        <Card className="p-4 bg-primary/5 border-primary/30">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-sm">কম্পিউটার দোকানের সব কমন সেবা এক ক্লিকে</p>
              <p className="text-xs text-muted-foreground">ফটোকপি, প্রিন্ট, স্ক্যান, ল্যামিনেশন, অনলাইন NID/জন্ম-নিবন্ধন/পাসপোর্ট, বিকাশ-নগদ, টাইপিং — সব রেডি।</p>
              <Button size="sm" className="mt-2" onClick={seedServices}>{COMMON_SERVICES.length}টি সেবা যোগ করুন</Button>
            </div>
          </div>
        </Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tab === "service" ? "সেবা খুঁজুন…" : "পণ্য খুঁজুন…"} className="pl-9" />
      </div>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <div className="space-y-2">
          {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কিছু নেই।</p>}
          {filtered.map((p) => {
            const isService = p.kind === "service";
            const low = !isService && Number(p.stock) <= Number(p.min_stock);
            return (
              <Card key={p.id} className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold truncate">{p.name}</p>
                      {low && <span className="inline-flex items-center gap-1 text-[10px] bg-orange-500/15 text-orange-700 dark:text-orange-300 px-1.5 py-0.5 rounded"><AlertTriangle className="h-3 w-3" /> লো-স্টক</span>}
                    </div>
                    {p.category && <p className="text-xs text-muted-foreground">{p.category}</p>}
                    {p.barcode && <p className="text-[10px] font-mono text-muted-foreground">⌗ {p.barcode}</p>}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {!isService && <span>স্টক: <b>{Number(p.stock).toLocaleString("bn-BD")} {p.unit}</b></span>}
                      {!isService && <span>কেনা: ৳{Number(p.cost_price).toLocaleString("bn-BD")}</span>}
                      <span>{isService ? "ফি" : "বিক্রি"}: <b>৳{Number(p.sell_price).toLocaleString("bn-BD")}</b>{isService && p.unit ? ` / ${p.unit}` : ""}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => { setEditing(p); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

type ConsumableMap = { id?: string; consumable_id: string; qty_per_unit: number; manual_select: boolean };

function ProductForm({ userId, initial, defaultKind, allowProduct = true, consumables = [], onSaved }: { userId: string; initial: Product | null; defaultKind: Kind; allowProduct?: boolean; consumables?: ConsumableOpt[]; onSaved: () => void }) {
  const [kind, setKind] = useState<Kind>(initial?.kind ?? defaultKind);
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? (defaultKind === "service" ? "টি" : "pcs"));
  const [costPrice, setCostPrice] = useState(initial?.cost_price.toString() ?? "0");
  const [sellPrice, setSellPrice] = useState(initial?.sell_price.toString() ?? "0");
  const [stock, setStock] = useState(initial?.stock.toString() ?? "0");
  const [minStock, setMinStock] = useState(initial?.min_stock.toString() ?? "0");
  const [barcode, setBarcode] = useState(initial?.barcode ?? "");
  const [mappings, setMappings] = useState<ConsumableMap[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const isService = kind === "service";

  // Load existing mappings (or seed legacy single mapping)
  useEffect(() => {
    if (!initial?.id) { setMappings([]); return; }
    supabase.from("shop_product_consumables")
      .select("id,consumable_id,qty_per_unit,manual_select")
      .eq("product_id", initial.id)
      .then(({ data }) => {
        const rows = (data ?? []) as any[];
        if (rows.length) {
          setMappings(rows.map((r) => ({
            id: r.id, consumable_id: r.consumable_id,
            qty_per_unit: Number(r.qty_per_unit) || 0,
            manual_select: !!r.manual_select,
          })));
        } else if (initial.consumable_id) {
          setMappings([{
            consumable_id: initial.consumable_id,
            qty_per_unit: Number(initial.consumable_qty_per_unit) || 0,
            manual_select: false,
          }]);
        } else {
          setMappings([]);
        }
      });
  }, [initial?.id]);

  const addMapping = () => setMappings((m) => [...m, { consumable_id: "", qty_per_unit: 0, manual_select: false }]);
  const updateMapping = (i: number, patch: Partial<ConsumableMap>) =>
    setMappings((m) => m.map((x, idx) => idx === i ? { ...x, ...patch } : x));
  const removeMapping = (i: number) => setMappings((m) => m.filter((_, idx) => idx !== i));

  const save = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setBusy(true);
    const payload = {
      user_id: userId,
      name: name.trim(),
      category: category.trim() || null,
      unit: unit.trim() || (isService ? "টি" : "pcs"),
      cost_price: isService ? 0 : (Number(costPrice) || 0),
      sell_price: Number(sellPrice) || 0,
      stock: isService ? 0 : (Number(stock) || 0),
      min_stock: isService ? 0 : (Number(minStock) || 0),
      barcode: isService ? null : (barcode.trim() || null),
      kind,
      consumable_id: null,
      consumable_qty_per_unit: 0,
    };
    let productId = initial?.id;
    if (initial) {
      const { error } = await supabase.from("shop_products").update(payload).eq("id", initial.id);
      if (error) { setBusy(false); return toast.error(error.message); }
    } else {
      const { data, error } = await supabase.from("shop_products").insert(payload).select("id").single();
      if (error || !data) { setBusy(false); return toast.error(error?.message ?? "ব্যর্থ"); }
      productId = (data as any).id;
    }

    // Sync mappings
    if (productId) {
      await supabase.from("shop_product_consumables").delete().eq("product_id", productId);
      const valid = mappings.filter((m) => m.consumable_id && (m.qty_per_unit > 0 || m.manual_select));
      if (valid.length) {
        await supabase.from("shop_product_consumables").insert(
          valid.map((m) => ({
            user_id: userId,
            product_id: productId,
            consumable_id: m.consumable_id,
            qty_per_unit: m.qty_per_unit,
            manual_select: m.manual_select,
          })),
        );
      }
    }

    setBusy(false);
    toast.success("সংরক্ষিত");
    onSaved();
  };

  return (
    <div className="space-y-3">
      {allowProduct && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setKind("service")}
            className={`rounded-lg border p-2 text-sm flex items-center justify-center gap-1 ${isService ? "border-primary bg-primary/10 font-semibold" : ""}`}>
            <Wrench className="h-4 w-4" /> সেবা
          </button>
          <button type="button" onClick={() => setKind("product")}
            className={`rounded-lg border p-2 text-sm flex items-center justify-center gap-1 ${!isService ? "border-primary bg-primary/10 font-semibold" : ""}`}>
            <Package className="h-4 w-4" /> পণ্য
          </button>
        </div>
      )}
      <div>
        <label className="text-xs font-medium">{isService ? "সেবার নাম *" : "পণ্যের নাম *"}</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={isService ? "যেমন: ফটোকপি (সাদাকালো)" : "যেমন: A4 কাগজ"} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium">ক্যাটাগরি</label>
          <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder={isService ? "ফটোকপি / প্রিন্ট" : "কাগজ"} />
        </div>
        <div>
          <label className="text-xs font-medium">ইউনিট</label>
          <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={isService ? "পৃষ্ঠা / টি" : "pcs / kg"} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {!isService && (
          <div>
            <label className="text-xs font-medium">কেনার দাম</label>
            <Input type="number" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} />
          </div>
        )}
        <div className={isService ? "col-span-2" : ""}>
          <label className="text-xs font-medium">{isService ? "ফি / প্রতি ইউনিট" : "বিক্রয় দাম"}</label>
          <Input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} />
        </div>
      </div>
      {!isService && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium">বর্তমান স্টক</label>
              <Input type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium">মিনিমাম স্টক</label>
              <Input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">বারকোড</label>
            <div className="flex gap-1">
              <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="স্ক্যান বা টাইপ" />
              <Button type="button" size="icon" variant="outline" onClick={() => setScanOpen(true)}>
                <ScanLine className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
      {consumables.length > 0 && (
        <div className="rounded-md border bg-muted/30 p-2 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold">কাগজ/কালি ম্যাপিং</p>
            <Button type="button" size="sm" variant="outline" onClick={addMapping}>
              <Plus className="h-3 w-3 mr-1" /> যোগ
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            অটো: প্রতি বিক্রিতে এত পরিমাণ কাটে। ম্যানুয়াল: বিক্রির সময় কতটা ব্যবহৃত আপনি বেছে নেবেন (যেমন ফটো-পেপার, লেমিনেটিং পেপার)।
          </p>
          {mappings.map((m, i) => {
            const c = consumables.find((x) => x.id === m.consumable_id);
            return (
              <div key={i} className="space-y-1 border-t pt-2 first:border-t-0 first:pt-0">
                <div className="flex gap-1">
                  <select value={m.consumable_id} onChange={(e) => updateMapping(i, { consumable_id: e.target.value })}
                    className="flex-1 h-8 rounded-md border bg-background px-2 text-xs">
                    <option value="">— বেছে নিন —</option>
                    {consumables.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <Button type="button" size="icon" variant="ghost" onClick={() => removeMapping(i)} className="h-8 w-8">
                    <Trash2 className="h-3 w-3 text-rose-500" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={m.manual_select}
                      onChange={(e) => updateMapping(i, { manual_select: e.target.checked })} />
                    <span>ম্যানুয়াল সিলেক্ট</span>
                  </label>
                  {!m.manual_select && (
                    <>
                      <span className="text-muted-foreground">প্রতি ইউনিটে:</span>
                      <Input type="number" value={m.qty_per_unit}
                        onChange={(e) => updateMapping(i, { qty_per_unit: Number(e.target.value) || 0 })}
                        className="w-16 h-7" />
                      <span className="text-muted-foreground">{c?.output_unit || c?.unit || ""}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {mappings.length === 0 && <p className="text-[10px] text-muted-foreground italic">এখনো কোনো ম্যাপিং নেই।</p>}
        </div>
      )}
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ করুন"}</Button>
      {!isService && (
        <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={(c) => { setBarcode(c); toast.success(`স্ক্যান: ${c}`); }} />
      )}
    </div>
  );
}

