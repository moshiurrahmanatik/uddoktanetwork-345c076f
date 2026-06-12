import { createFileRoute } from "@tanstack/react-router";
import { AccountGate } from "@/components/AccountGate";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Pencil, Trash2, AlertTriangle, Wrench, Boxes, Banknote, PackagePlus, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { applyConsumableUsageForSale } from "@/lib/shop-consumables";

export const Route = createFileRoute("/shop/assets")({
  head: () => ({ meta: [{ title: "মূলধন ও সম্পদ — দোকান" }] }),
  component: () => (<AccountGate allow="shop"><AssetsPage /></AccountGate>),
});

type Equipment = {
  id: string; name: string; category: string | null; purchase_date: string | null;
  price: number; status: string; notes: string | null;
};
type Consumable = {
  id: string; name: string; unit: string; output_unit: string | null; output_per_unit: number;
  current_stock: number; reorder_level: number; unit_cost: number; notes: string | null;
};
type Txn = {
  id: string; consumable_id: string; txn_date: string; txn_type: string;
  quantity: number; unit_cost: number; total_cost: number; notes: string | null;
};

function AssetsPage() {
  const { user } = useAuth();
  const [tab, setTab] = usePersistentState<"equipment" | "consumables">("shop.assets.tab", "consumables");
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [consumables, setConsumables] = useState<Consumable[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [loading, setLoading] = useState(true);

  const [eqOpen, setEqOpen] = useState(false);
  const [eqEdit, setEqEdit] = useState<Equipment | null>(null);
  const [coOpen, setCoOpen] = useState(false);
  const [coEdit, setCoEdit] = useState<Consumable | null>(null);
  const [txnOpen, setTxnOpen] = useState<Consumable | null>(null);

  const load = async () => {
    setLoading(true);
    const [e, c, t] = await Promise.all([
      supabase.from("shop_equipment").select("*").order("purchase_date", { ascending: false }),
      supabase.from("shop_consumables").select("*").order("name"),
      supabase.from("shop_consumable_txns").select("*").order("txn_date", { ascending: false }).limit(100),
    ]);
    setEquipment((e.data as Equipment[]) ?? []);
    setConsumables((c.data as Consumable[]) ?? []);
    setTxns((t.data as Txn[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const totals = useMemo(() => {
    const equipTotal = equipment.reduce((s, e) => s + Number(e.price || 0), 0);
    const stockValue = consumables.reduce((s, c) => s + Number(c.current_stock || 0) * Number(c.unit_cost || 0), 0);
    const monthStart = new Date().toISOString().slice(0, 7) + "-01";
    const monthUsed = txns
      .filter((t) => t.txn_type === "usage" && t.txn_date >= monthStart)
      .reduce((s, t) => s + Number(t.total_cost || 0), 0);
    const lowStock = consumables.filter((c) => Number(c.current_stock) <= Number(c.reorder_level)).length;
    return { equipTotal, stockValue, monthUsed, lowStock };
  }, [equipment, consumables, txns]);

  const removeEq = async (id: string) => {
    if (!confirm("মুছবেন?")) return;
    const { error } = await supabase.from("shop_equipment").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };
  const removeCo = async (id: string) => {
    if (!confirm("মুছবেন? সকল লেনদেনও মুছে যাবে।")) return;
    const { error } = await supabase.from("shop_consumables").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  const [syncing, setSyncing] = useState(false);
  const syncPastSales = async () => {
    if (!user) return;
    if (!confirm("পুরানো বিক্রয়গুলো স্ক্যান করে কাগজ/কালি কেটে নেওয়া হবে। চালিয়ে যাবেন?")) return;
    setSyncing(true);
    try {
      const { data: doneTxns } = await supabase.from("shop_consumable_txns")
        .select("reference_sale_id").not("reference_sale_id", "is", null);
      const doneIds = new Set((doneTxns ?? []).map((t: any) => t.reference_sale_id));
      const { data: sales } = await supabase.from("shop_sales").select("id");
      const pending = ((sales ?? []) as any[]).filter((s) => !doneIds.has(s.id));
      if (pending.length === 0) { toast.success("সব বিক্রয় ইতিমধ্যে সিঙ্ক হয়েছে"); setSyncing(false); return; }
      let processed = 0;
      for (const s of pending) {
        const { data: items } = await supabase.from("shop_sale_items")
          .select("product_id,quantity,extra_consumables").eq("sale_id", s.id);
        if (!items?.length) continue;
        await applyConsumableUsageForSale(user.id, s.id, items.map((it: any) => ({
          product_id: it.product_id, quantity: Number(it.quantity),
          extra_consumables: Array.isArray(it.extra_consumables) ? it.extra_consumables : [],
        })));
        processed++;
      }
      toast.success(`${processed} টি বিক্রয় সিঙ্ক হয়েছে`);
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "সিঙ্কে সমস্যা");
    } finally {
      setSyncing(false);
    }
  };

  const [presetBusy, setPresetBusy] = useState(false);
  const runPrinterPreset = async () => {
    if (!user) return;
    if (!confirm("৪ রঙের কালি (কালো/সায়ান/ম্যাজেন্টা/হলুদ), ৮০gsm ও ৭০gsm কাগজ, ফটো পেপার, লেমিনেটিং পেপার (আইডি/বড়) এবং প্রিন্ট/ফটোকপি/ফটো প্রিন্ট/লেমিনেটিং সেবা যোগ করা হবে। যেগুলো আগে থেকে আছে সেগুলো বাদ যাবে। চালিয়ে যাবেন?")) return;
    setPresetBusy(true);
    try {
      // 1) Consumables
      const presetCons = [
        { name: "কালো কালি (Black)", unit: "ml", output_unit: "পেজ", output_per_unit: 150, current_stock: 0, reorder_level: 10, unit_cost: 5 },
        { name: "সায়ান কালি (Cyan)", unit: "ml", output_unit: "পেজ", output_per_unit: 200, current_stock: 0, reorder_level: 10, unit_cost: 5 },
        { name: "ম্যাজেন্টা কালি (Magenta)", unit: "ml", output_unit: "পেজ", output_per_unit: 200, current_stock: 0, reorder_level: 10, unit_cost: 5 },
        { name: "হলুদ কালি (Yellow)", unit: "ml", output_unit: "পেজ", output_per_unit: 200, current_stock: 0, reorder_level: 10, unit_cost: 5 },
        { name: "A4 কাগজ (৮০gsm)", unit: "রিম", output_unit: "পাতা", output_per_unit: 500, current_stock: 0, reorder_level: 1, unit_cost: 350 },
        { name: "A4 কাগজ (৭০gsm)", unit: "রিম", output_unit: "পাতা", output_per_unit: 500, current_stock: 0, reorder_level: 1, unit_cost: 300 },
        { name: "ফটো পেপার (বক্স)", unit: "বক্স", output_unit: "বক্স", output_per_unit: 1, current_stock: 0, reorder_level: 5, unit_cost: 15 },
        { name: "লেমিনেটিং পেপার (আইডি কার্ড)", unit: "পিস", output_unit: "পিস", output_per_unit: 1, current_stock: 0, reorder_level: 10, unit_cost: 5 },
        { name: "লেমিনেটিং পেপার (বড় কাগজ)", unit: "পিস", output_unit: "পিস", output_per_unit: 1, current_stock: 0, reorder_level: 10, unit_cost: 15 },
      ];
      const { data: existingCons } = await supabase.from("shop_consumables").select("id,name").eq("user_id", user.id);
      const existingNames = new Set((existingCons ?? []).map((c: any) => c.name));
      const toInsert = presetCons.filter((c) => !existingNames.has(c.name)).map((c) => ({ user_id: user.id, ...c }));
      if (toInsert.length) {
        const { error } = await supabase.from("shop_consumables").insert(toInsert);
        if (error) throw error;
      }
      const { data: allCons } = await supabase.from("shop_consumables").select("id,name").eq("user_id", user.id);
      const byName: Record<string, string> = {};
      (allCons ?? []).forEach((c: any) => { byName[c.name] = c.id; });

      // 2) Services + mappings
      const blk = byName["কালো কালি (Black)"];
      const cy = byName["সায়ান কালি (Cyan)"];
      const mg = byName["ম্যাজেন্টা কালি (Magenta)"];
      const yl = byName["হলুদ কালি (Yellow)"];
      const p80 = byName["A4 কাগজ (৮০gsm)"];
      const p70 = byName["A4 কাগজ (৭০gsm)"];
      const photo = byName["ফটো পেপার (বক্স)"];
      const lamId = byName["লেমিনেটিং পেপার (আইডি কার্ড)"];
      const lamBig = byName["লেমিনেটিং পেপার (বড় কাগজ)"];

      const services: { name: string; price: number; mappings: { cid: string; qty: number; manual?: boolean }[] }[] = [
        { name: "সাদা-কালো প্রিন্ট", price: 3, mappings: [
          { cid: blk, qty: 1 }, { cid: p80, qty: 1 },
        ] },
        { name: "রঙিন প্রিন্ট", price: 10, mappings: [
          { cid: blk, qty: 0.5 }, { cid: cy, qty: 0.5 }, { cid: mg, qty: 0.5 }, { cid: yl, qty: 0.5 }, { cid: p80, qty: 1 },
        ] },
        { name: "ফটোকপি", price: 2, mappings: [
          { cid: blk, qty: 1 }, { cid: p70, qty: 1 },
        ] },
        { name: "ফটো প্রিন্ট", price: 20, mappings: [
          { cid: blk, qty: 0.3 }, { cid: cy, qty: 0.3 }, { cid: mg, qty: 0.3 }, { cid: yl, qty: 0.3 },
          { cid: photo, qty: 0, manual: true },
        ] },
        { name: "লেমিনেটিং (আইডি কার্ড)", price: 30, mappings: [
          { cid: lamId, qty: 0, manual: true },
        ] },
        { name: "লেমিনেটিং (বড় কাগজ)", price: 60, mappings: [
          { cid: lamBig, qty: 0, manual: true },
        ] },
      ];

      const { data: existingProds } = await supabase.from("shop_products").select("id,name").eq("user_id", user.id);
      const existingProdNames = new Map<string, string>((existingProds ?? []).map((p: any) => [p.name, p.id]));
      for (const s of services) {
        let prodId = existingProdNames.get(s.name);
        if (!prodId) {
          const { data: ins, error } = await supabase.from("shop_products").insert({
            user_id: user.id, name: s.name, kind: "service", sell_price: s.price, cost_price: 0, unit: "টি", stock: 0,
          }).select("id").single();
          if (error || !ins) throw error ?? new Error("পণ্য তৈরি ব্যর্থ");
          prodId = ins.id;
        }
        await supabase.from("shop_product_consumables").delete().eq("product_id", prodId);
        const rows = s.mappings.filter((m) => m.cid).map((m) => ({
          user_id: user.id, product_id: prodId, consumable_id: m.cid,
          qty_per_unit: m.qty, manual_select: !!m.manual,
        }));
        if (rows.length) {
          const { error } = await supabase.from("shop_product_consumables").insert(rows);
          if (error) throw error;
        }
      }

      toast.success("প্রিন্টার প্রিসেট তৈরি হয়েছে! এখন স্টক/দাম আপডেট করে নিন।");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "প্রিসেট সেটআপে সমস্যা");
    } finally {
      setPresetBusy(false);
    }
  };




  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">মূলধন ও সম্পদ</h1>
        <p className="text-sm text-muted-foreground">যন্ত্রপাতি ও কাগজ-কালির হিসাব</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Banknote className="h-4 w-4 text-indigo-600" /> যন্ত্রপাতির মূলধন</div>
          <p className="text-xl font-bold">৳ {totals.equipTotal.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Boxes className="h-4 w-4 text-emerald-600" /> স্টকের মূল্য</div>
          <p className="text-xl font-bold">৳ {totals.stockValue.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><PackagePlus className="h-4 w-4 text-rose-600" /> এই মাসে ব্যবহৃত</div>
          <p className="text-xl font-bold">৳ {totals.monthUsed.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="h-4 w-4 text-orange-600" /> লো-স্টক</div>
          <p className="text-xl font-bold">{totals.lowStock}টি</p>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="consumables"><Boxes className="h-4 w-4 mr-1" /> কাগজ/কালি</TabsTrigger>
          <TabsTrigger value="equipment"><Wrench className="h-4 w-4 mr-1" /> যন্ত্রপাতি</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "equipment" && (
        <>
          <div className="flex justify-end">
            <Dialog open={eqOpen} onOpenChange={(v) => { setEqOpen(v); if (!v) setEqEdit(null); }}>
              <DialogTrigger asChild><Button onClick={() => setEqEdit(null)}><Plus className="h-4 w-4 mr-1" /> নতুন যন্ত্র</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{eqEdit ? "সম্পাদনা" : "নতুন যন্ত্রপাতি"}</DialogTitle></DialogHeader>
                <EquipmentForm userId={user?.id ?? ""} initial={eqEdit} onSaved={() => { setEqOpen(false); setEqEdit(null); load(); }} />
              </DialogContent>
            </Dialog>
          </div>
          {loading ? <p className="text-sm text-muted-foreground">লোড…</p> : (
            <div className="space-y-2">
              {equipment.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কোনো যন্ত্র নেই।</p>}
              {equipment.map((e) => (
                <Card key={e.id} className="p-3 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{e.name}</p>
                    {e.category && <p className="text-xs text-muted-foreground">{e.category}</p>}
                    <p className="text-xs text-muted-foreground">{e.purchase_date ?? ""} • {e.status}</p>
                    {e.notes && <p className="text-xs">{e.notes}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-indigo-600">৳{Number(e.price).toLocaleString("bn-BD")}</p>
                    <div className="flex gap-1 justify-end">
                      <Button size="icon" variant="ghost" onClick={() => { setEqEdit(e); setEqOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => removeEq(e.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "consumables" && (
        <>
          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={syncPastSales} disabled={syncing}>
                <RefreshCw className={`h-4 w-4 mr-1 ${syncing ? "animate-spin" : ""}`} /> পুরানো বিক্রয় সিঙ্ক
              </Button>
              <Button variant="secondary" size="sm" onClick={runPrinterPreset} disabled={presetBusy}>
                <Sparkles className={`h-4 w-4 mr-1 ${presetBusy ? "animate-pulse" : ""}`} /> প্রিন্টার প্রিসেট
              </Button>
            </div>
            <Dialog open={coOpen} onOpenChange={(v) => { setCoOpen(v); if (!v) setCoEdit(null); }}>
              <DialogTrigger asChild><Button onClick={() => setCoEdit(null)}><Plus className="h-4 w-4 mr-1" /> নতুন আইটেম</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{coEdit ? "সম্পাদনা" : "নতুন কনজিউমেবল"}</DialogTitle></DialogHeader>
                <ConsumableForm userId={user?.id ?? ""} initial={coEdit} onSaved={() => { setCoOpen(false); setCoEdit(null); load(); }} />
              </DialogContent>
            </Dialog>
          </div>
          {loading ? <p className="text-sm text-muted-foreground">লোড…</p> : (
            <div className="space-y-2">
              {consumables.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কোনো আইটেম নেই। যেমন: A4 কাগজ (১ রিম = ৫০০ পাতা), টোনার কার্ট্রিজ (১টি = ২০০০ প্রিন্ট)।</p>}
              {consumables.map((c) => {
                const low = Number(c.current_stock) <= Number(c.reorder_level);
                const remainingOutput = Number(c.current_stock) * Number(c.output_per_unit);
                return (
                  <Card key={c.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{c.name}</p>
                          {low && <span className="text-[10px] bg-orange-500/15 text-orange-700 dark:text-orange-300 px-1.5 py-0.5 rounded">লো-স্টক</span>}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          ১ {c.unit} = {Number(c.output_per_unit).toLocaleString("bn-BD")} {c.output_unit || c.unit} • ৳{Number(c.unit_cost).toLocaleString("bn-BD")}/{c.unit}
                        </p>
                        <p className="text-xs mt-1">
                          স্টক: <b>{Number(c.current_stock).toLocaleString("bn-BD")} {c.unit}</b>
                          {" • আনুমানিক "}
                          <b>{remainingOutput.toLocaleString("bn-BD")} {c.output_unit || c.unit}</b> বাকি
                        </p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button size="sm" variant="outline" onClick={() => setTxnOpen(c)}><Plus className="h-3 w-3 mr-1" /> লেনদেন</Button>
                        <div className="flex gap-1 justify-end">
                          <Button size="icon" variant="ghost" onClick={() => { setCoEdit(c); setCoOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => removeCo(c.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {txns.length > 0 && (
            <Card className="p-3">
              <p className="text-sm font-semibold mb-2">সর্বশেষ লেনদেন</p>
              <div className="space-y-1 max-h-64 overflow-y-auto text-xs">
                {txns.slice(0, 30).map((t) => {
                  const c = consumables.find((x) => x.id === t.consumable_id);
                  return (
                    <div key={t.id} className="flex justify-between gap-2 border-b pb-1">
                      <span className="truncate">
                        {t.txn_date} • {c?.name ?? "?"} • <b>{t.txn_type === "purchase" ? "কেনা" : t.txn_type === "usage" ? "ব্যবহার" : "সমন্বয়"}</b>
                      </span>
                      <span className="shrink-0">{Number(t.quantity).toLocaleString("bn-BD")} {t.txn_type === "usage" ? (c?.output_unit || c?.unit) : c?.unit} • ৳{Number(t.total_cost).toLocaleString("bn-BD")}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </>
      )}

      <Dialog open={!!txnOpen} onOpenChange={(v) => { if (!v) setTxnOpen(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>লেনদেন — {txnOpen?.name}</DialogTitle></DialogHeader>
          {txnOpen && (
            <TxnForm userId={user?.id ?? ""} consumable={txnOpen} onSaved={() => { setTxnOpen(null); load(); }} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EquipmentForm({ userId, initial, onSaved }: { userId: string; initial: Equipment | null; onSaved: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [date, setDate] = useState(initial?.purchase_date ?? new Date().toISOString().slice(0, 10));
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [status, setStatus] = useState(initial?.status ?? "active");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim() || !price) return toast.error("নাম ও দাম দিন");
    setBusy(true);
    const payload = { name: name.trim(), category: category.trim() || null, purchase_date: date || null, price: Number(price) || 0, status, notes: notes.trim() || null };
    const { error } = initial
      ? await supabase.from("shop_equipment").update(payload).eq("id", initial.id)
      : await supabase.from("shop_equipment").insert({ user_id: userId, ...payload });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("সংরক্ষিত"); onSaved();
  };

  return (
    <div className="space-y-3">
      <div><label className="text-xs font-medium">নাম *</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: প্রিন্টার HP M126" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="text-xs font-medium">ক্যাটাগরি</label>
          <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="প্রিন্টার/কম্পিউটার…" /></div>
        <div><label className="text-xs font-medium">কেনার তারিখ</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="text-xs font-medium">দাম (৳) *</label>
          <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
        <div><label className="text-xs font-medium">অবস্থা</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full h-9 rounded-md border bg-background px-2 text-sm">
            <option value="active">সচল</option>
            <option value="repair">মেরামতে</option>
            <option value="retired">পুরাতন/অব্যবহৃত</option>
          </select></div>
      </div>
      <div><label className="text-xs font-medium">নোট</label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
    </div>
  );
}

function ConsumableForm({ userId, initial, onSaved }: { userId: string; initial: Consumable | null; onSaved: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "রিম");
  const [outputUnit, setOutputUnit] = useState(initial?.output_unit ?? "পৃষ্ঠা");
  const [outputPer, setOutputPer] = useState(initial ? String(initial.output_per_unit) : "500");
  const [stock, setStock] = useState(initial ? String(initial.current_stock) : "0");
  const [reorder, setReorder] = useState(initial ? String(initial.reorder_level) : "1");
  const [cost, setCost] = useState(initial ? String(initial.unit_cost) : "0");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setBusy(true);
    const payload = {
      name: name.trim(), unit: unit.trim() || "pcs", output_unit: outputUnit.trim() || null,
      output_per_unit: Number(outputPer) || 1, current_stock: Number(stock) || 0,
      reorder_level: Number(reorder) || 0, unit_cost: Number(cost) || 0,
      notes: notes.trim() || null,
    };
    const { error } = initial
      ? await supabase.from("shop_consumables").update(payload).eq("id", initial.id)
      : await supabase.from("shop_consumables").insert({ user_id: userId, ...payload });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("সংরক্ষিত"); onSaved();
  };

  return (
    <div className="space-y-3">
      <div><label className="text-xs font-medium">নাম *</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: A4 কাগজ" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="text-xs font-medium">ইউনিট</label>
          <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="রিম/বোতল/কার্ট্রিজ" /></div>
        <div><label className="text-xs font-medium">আউটপুট ইউনিট</label>
          <Input value={outputUnit} onChange={(e) => setOutputUnit(e.target.value)} placeholder="পৃষ্ঠা/প্রিন্ট" /></div>
      </div>
      <div>
        <label className="text-xs font-medium">১ {unit || "ইউনিট"} = কত {outputUnit || "আউটপুট"}?</label>
        <Input type="number" value={outputPer} onChange={(e) => setOutputPer(e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div><label className="text-xs font-medium">স্টক ({unit})</label>
          <Input type="number" value={stock} onChange={(e) => setStock(e.target.value)} /></div>
        <div><label className="text-xs font-medium">রিঅর্ডার</label>
          <Input type="number" value={reorder} onChange={(e) => setReorder(e.target.value)} /></div>
        <div><label className="text-xs font-medium">খরচ/{unit}</label>
          <Input type="number" value={cost} onChange={(e) => setCost(e.target.value)} /></div>
      </div>
      <div><label className="text-xs font-medium">নোট</label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
    </div>
  );
}

function TxnForm({ userId, consumable, onSaved }: { userId: string; consumable: Consumable; onSaved: () => void }) {
  const [type, setType] = useState<"purchase" | "usage" | "adjust">("purchase");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [qty, setQty] = useState("1");
  const [cost, setCost] = useState(String(consumable.unit_cost));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const isUsage = type === "usage";

  const save = async () => {
    if (!qty || Number(qty) <= 0) return toast.error("পরিমাণ দিন");
    setBusy(true);
    const q = Number(qty);
    const unitCost = Number(cost) || 0;
    const total = q * unitCost;

    const { error: terr } = await supabase.from("shop_consumable_txns").insert({
      user_id: userId, consumable_id: consumable.id, txn_date: date, txn_type: type,
      quantity: q, unit_cost: unitCost, total_cost: total,
      notes: notes.trim() || null,
    });
    if (terr) { setBusy(false); return toast.error(terr.message); }

    // Update stock: purchase adds in `unit`, usage subtracts in output-units
    let newStock = Number(consumable.current_stock);
    if (type === "purchase") newStock += q;
    else if (type === "usage") newStock -= q / (Number(consumable.output_per_unit) || 1);
    else newStock = q; // adjust = set exact stock
    newStock = Math.max(0, newStock);

    const patch: any = { current_stock: newStock };
    if (type === "purchase" && unitCost > 0) patch.unit_cost = unitCost;
    const { error: uerr } = await supabase.from("shop_consumables").update(patch).eq("id", consumable.id);
    setBusy(false);
    if (uerr) return toast.error(uerr.message);
    toast.success("সংরক্ষিত"); onSaved();
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {([
          ["purchase", "কেনা"], ["usage", "ব্যবহার"], ["adjust", "সমন্বয়"],
        ] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setType(k)}
            className={`rounded-md border p-2 text-sm ${type === k ? "border-primary bg-primary/10 font-semibold" : ""}`}>{l}</button>
        ))}
      </div>
      <div><label className="text-xs font-medium">তারিখ</label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div>
        <label className="text-xs font-medium">
          পরিমাণ ({isUsage ? (consumable.output_unit || consumable.unit) : consumable.unit})
        </label>
        <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      {type === "purchase" && (
        <div><label className="text-xs font-medium">খরচ/{consumable.unit}</label>
          <Input type="number" value={cost} onChange={(e) => setCost(e.target.value)} /></div>
      )}
      <div><label className="text-xs font-medium">নোট</label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
    </div>
  );
}
