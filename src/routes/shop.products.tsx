import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, AlertTriangle, Search, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { BarcodeScanner } from "@/components/BarcodeScanner";

export const Route = createFileRoute("/shop/products")({
  head: () => ({ meta: [{ title: "পণ্য ও স্টক — দোকান" }] }),
  component: ProductsPage,
});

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
};

function ProductsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [query, setQuery] = usePersistentState("shop.products.q", "");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("shop_products").select("*").order("name");
    setItems((data as Product[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const filtered = items.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.category ?? "").toLowerCase().includes(q) || (p.barcode ?? "").toLowerCase().includes(q);
  });

  const remove = async (id: string) => {
    if (!confirm("এই পণ্যটি মুছে ফেলবেন?")) return;
    const { error } = await supabase.from("shop_products").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">পণ্য ও স্টক</h1>
          <p className="text-sm text-muted-foreground">{items.length} টি পণ্য</p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing(null)}><Plus className="h-4 w-4 mr-1" /> পণ্য</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "পণ্য সম্পাদনা" : "নতুন পণ্য"}</DialogTitle></DialogHeader>
            <ProductForm
              userId={user?.id ?? ""}
              initial={editing}
              onSaved={() => { setOpen(false); setEditing(null); load(); }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="পণ্য খুঁজুন…" className="pl-9" />
      </div>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <div className="space-y-2">
          {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কোনো পণ্য নেই। প্রথম পণ্য যোগ করুন।</p>}
          {filtered.map((p) => {
            const low = Number(p.stock) <= Number(p.min_stock);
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
                      <span>স্টক: <b>{Number(p.stock).toLocaleString("bn-BD")} {p.unit}</b></span>
                      <span>কেনা: ৳{Number(p.cost_price).toLocaleString("bn-BD")}</span>
                      <span>বিক্রি: <b>৳{Number(p.sell_price).toLocaleString("bn-BD")}</b></span>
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

function ProductForm({ userId, initial, onSaved }: { userId: string; initial: Product | null; onSaved: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "pcs");
  const [costPrice, setCostPrice] = useState(initial?.cost_price.toString() ?? "0");
  const [sellPrice, setSellPrice] = useState(initial?.sell_price.toString() ?? "0");
  const [stock, setStock] = useState(initial?.stock.toString() ?? "0");
  const [minStock, setMinStock] = useState(initial?.min_stock.toString() ?? "0");
  const [barcode, setBarcode] = useState(initial?.barcode ?? "");
  const [scanOpen, setScanOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) return toast.error("পণ্যের নাম দিন");
    setBusy(true);
    const payload = {
      user_id: userId,
      name: name.trim(),
      category: category.trim() || null,
      unit: unit.trim() || "pcs",
      cost_price: Number(costPrice) || 0,
      sell_price: Number(sellPrice) || 0,
      stock: Number(stock) || 0,
      min_stock: Number(minStock) || 0,
      barcode: barcode.trim() || null,
    };
    const { error } = initial
      ? await supabase.from("shop_products").update(payload).eq("id", initial.id)
      : await supabase.from("shop_products").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("সংরক্ষিত");
    onSaved();
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs font-medium">পণ্যের নাম *</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: A4 কাগজ" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium">ক্যাটাগরি</label>
          <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="কাগজ" />
        </div>
        <div>
          <label className="text-xs font-medium">ইউনিট</label>
          <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pcs / kg / pack" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium">কেনার দাম</label>
          <Input type="number" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium">বিক্রয় দাম</label>
          <Input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium">বর্তমান স্টক</label>
          <Input type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium">মিনিমাম স্টক (অ্যালার্টের জন্য)</label>
          <Input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="text-xs font-medium">বারকোড</label>
        <div className="flex gap-1">
          <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="স্ক্যান করুন বা টাইপ করুন" />
          <Button type="button" size="icon" variant="outline" onClick={() => setScanOpen(true)} title="স্ক্যান">
            <ScanLine className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ করুন"}</Button>
      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={(c) => { setBarcode(c); toast.success(`স্ক্যান: ${c}`); }} />
    </div>
  );
}
