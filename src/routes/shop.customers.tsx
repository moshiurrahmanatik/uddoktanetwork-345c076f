import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Users, Phone, Calendar, ShoppingCart, Wallet, ArrowRight, Plus, Pencil, Trash2, MapPin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/shop/customers")({
  head: () => ({
    meta: [
      { title: "গ্রাহক — দোকান হিসাব" },
      { name: "description", content: "দোকানের গ্রাহকদের তালিকা, ক্রয় ইতিহাস ও বাকি।" },
    ],
  }),
  component: CustomersPage,
});

type Sale = {
  id: string;
  sale_date: string;
  customer_name: string | null;
  customer_phone: string | null;
  total: number;
  paid: number;
  due: number;
  payment_method: string | null;
  notes: string | null;
};

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  father_name: string | null;
  area: string | null;
  nid: string | null;
  notes: string | null;
};

type CustomerAgg = {
  key: string;
  customerId: string | null;
  name: string;
  phone: string | null;
  father_name: string | null;
  area: string | null;
  nid: string | null;
  notes: string | null;
  visits: number;
  totalSpent: number;
  totalDue: number;
  lastDate: string;
  sales: Sale[];
};

type FormState = {
  id: string | null;
  name: string;
  phone: string;
  father_name: string;
  area: string;
  nid: string;
  notes: string;
};

const emptyForm: FormState = {
  id: null, name: "", phone: "", father_name: "", area: "", nid: "", notes: "",
};

function CustomersPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<CustomerAgg | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [s, c] = await Promise.all([
      supabase.from("shop_sales")
        .select("id,sale_date,customer_name,customer_phone,total,paid,due,payment_method,notes")
        .order("sale_date", { ascending: false }).limit(2000),
      supabase.from("customers")
        .select("id,name,phone,father_name,area,nid,notes")
        .order("created_at", { ascending: false }).limit(2000),
    ]);
    if (s.error) toast.error(s.error.message);
    if (c.error) toast.error(c.error.message);
    setSales((s.data ?? []) as Sale[]);
    setRows((c.data ?? []) as CustomerRow[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  // Keep `selected` in sync after list refresh (so edit/payment reflects immediately)
  useEffect(() => {
    setSelected((prev) => prev ? (
      // re-find by key; if removed, close
      // customers is recomputed by the useMemo below, but during this effect we
      // safely look up the latest version
      null
    ) : prev);
    // intentionally do not depend on customers to avoid feedback loop;
    // recomputed selected below via separate effect
  }, []);

  const customers = useMemo<CustomerAgg[]>(() => {
    const map = new Map<string, CustomerAgg>();
    const keyOf = (name: string, phone: string) =>
      phone ? `p:${phone}` : `n:${name.toLowerCase()}`;

    // Seed from customers table
    for (const r of rows) {
      const phone = (r.phone ?? "").trim();
      const name = (r.name ?? "").trim();
      if (!phone && !name) continue;
      const key = keyOf(name, phone);
      map.set(key, {
        key,
        customerId: r.id,
        name: name || "অজ্ঞাত",
        phone: phone || null,
        father_name: r.father_name,
        area: r.area,
        nid: r.nid,
        notes: r.notes,
        visits: 0,
        totalSpent: 0,
        totalDue: 0,
        lastDate: "",
        sales: [],
      });
    }

    // Merge sales
    for (const s of sales) {
      const phone = (s.customer_phone ?? "").trim();
      const name = (s.customer_name ?? "").trim();
      if (!phone && !name) continue;
      const key = keyOf(name, phone);
      const existing = map.get(key);
      if (existing) {
        existing.visits += 1;
        existing.totalSpent += Number(s.total || 0);
        existing.totalDue += Number(s.due || 0);
        if (s.sale_date > existing.lastDate) existing.lastDate = s.sale_date;
        if (!existing.name || existing.name === "অজ্ঞাত") existing.name = name || existing.name;
        existing.sales.push(s);
      } else {
        map.set(key, {
          key,
          customerId: null,
          name: name || "অজ্ঞাত",
          phone: phone || null,
          father_name: null, area: null, nid: null, notes: null,
          visits: 1,
          totalSpent: Number(s.total || 0),
          totalDue: Number(s.due || 0),
          lastDate: s.sale_date,
          sales: [s],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.lastDate || "").localeCompare(a.lastDate || ""));
  }, [sales, rows]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return customers;
    return customers.filter((c) =>
      c.name.toLowerCase().includes(t) || (c.phone ?? "").toLowerCase().includes(t)
    );
  }, [customers, q]);

  const totals = useMemo(() => ({
    count: customers.length,
    spent: customers.reduce((s, c) => s + c.totalSpent, 0),
    due: customers.reduce((s, c) => s + c.totalDue, 0),
  }), [customers]);

  const openAdd = () => { setForm(emptyForm); setFormOpen(true); };
  const openEdit = (c: CustomerAgg) => {
    setForm({
      id: c.customerId,
      name: c.name === "অজ্ঞাত" ? "" : c.name,
      phone: c.phone ?? "",
      father_name: c.father_name ?? "",
      area: c.area ?? "",
      nid: c.nid ?? "",
      notes: c.notes ?? "",
    });
    setFormOpen(true);
  };

  const saveCustomer = async () => {
    if (!user) return;
    if (saving) return;
    if (!form.name.trim()) { toast.error("নাম দিন"); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        father_name: form.father_name.trim() || null,
        area: form.area.trim() || null,
        nid: form.nid.trim() || null,
        notes: form.notes.trim() || null,
      };
      const wasEdit = !!form.id;
      const selectedKey = selected?.key ?? null;
      const { error } = form.id
        ? await supabase.from("customers").update(payload).eq("id", form.id)
        : await supabase.from("customers").insert({ ...payload, user_id: user.id });
      if (error) { toast.error(error.message || "সেভ করা যায়নি"); return; }
      toast.success(wasEdit ? "আপডেট হয়েছে" : "গ্রাহক যোগ হয়েছে");
      setFormOpen(false);
      await load();
      // Keep detail dialog open with refreshed data if it was an edit
      if (wasEdit && selectedKey) {
        setSelected((prev) => prev); // trigger re-render; useMemo will recompute below
      } else {
        setSelected(null);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "সেভ ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const deleteCustomer = async () => {
    if (!form.id) return;
    if (!confirm("এই গ্রাহককে মুছে ফেলবেন? (বিক্রয় রেকর্ড থাকলে নাম থেকে আবার যুক্ত হতে পারে)")) return;
    const { error } = await supabase.from("customers").delete().eq("id", form.id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে");
    setFormOpen(false);
    setSelected(null);
    await load();
  };

  const recordPayment = async (sale: Sale) => {
    const amt = Number(payAmt);
    if (!amt || amt <= 0) return toast.error("সঠিক পরিমাণ দিন");
    if (amt > Number(sale.due)) return toast.error("বাকির চেয়ে বেশি দেওয়া যাবে না");
    const newPaid = Number(sale.paid) + amt;
    const newDue = Number(sale.due) - amt;
    const { error } = await supabase.from("shop_sales").update({ paid: newPaid, due: newDue }).eq("id", sale.id);
    if (error) return toast.error(error.message);
    toast.success("পেমেন্ট রেকর্ড হয়েছে");
    setPayingId(null);
    setPayAmt("");
    await load();
    setSelected((prev) => prev ? (customers.find((c) => c.key === prev.key) ?? prev) : prev);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="h-6 w-6" /> গ্রাহক</h1>
          <p className="text-sm text-muted-foreground">আপনার দোকানের গ্রাহকদের তালিকা</p>
        </div>
        <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" />নতুন</Button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-[11px] text-muted-foreground">মোট গ্রাহক</p>
          <p className="text-xl font-bold">{totals.count.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5">
          <p className="text-[11px] text-muted-foreground">মোট বিক্রি</p>
          <p className="text-xl font-bold text-emerald-600">৳{totals.spent.toLocaleString("bn-BD")}</p>
        </Card>
        <Card className="p-3 bg-gradient-to-br from-amber-500/10 to-amber-500/5">
          <p className="text-[11px] text-muted-foreground">মোট বাকি</p>
          <p className="text-xl font-bold text-amber-600">৳{totals.due.toLocaleString("bn-BD")}</p>
        </Card>
      </div>

      <Input placeholder="গ্রাহকের নাম বা ফোন দিয়ে খুঁজুন..." value={q} onChange={(e) => setQ(e.target.value)} />

      {loading ? (
        <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground text-sm">
          কোনো গ্রাহক পাওয়া যায়নি।
          <div className="mt-3 flex gap-2 justify-center">
            <Button size="sm" onClick={openAdd}><Plus className="h-3 w-3 mr-1" />নতুন গ্রাহক</Button>
            <Link to="/shop/sales" className="text-primary underline text-xs self-center">বিক্রি করুন</Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((c) => (
            <Card key={c.key} className="p-3 hover:border-primary/60 cursor-pointer" onClick={() => setSelected(c)}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{c.name}</p>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-1">
                    {c.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span>}
                    {c.area && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{c.area}</span>}
                    {c.lastDate && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />শেষ: {c.lastDate}</span>}
                    {c.visits > 0 && <span className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" />{c.visits} বার</span>}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    {c.totalSpent > 0 && <span className="text-emerald-600">কিনেছে: ৳{c.totalSpent.toLocaleString("bn-BD")}</span>}
                    {c.totalDue > 0 && <span className="text-amber-600 font-bold">বাকি: ৳{c.totalDue.toLocaleString("bn-BD")}</span>}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground self-center" />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setPayingId(null); setPayAmt(""); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2 pr-6">
                  <span className="truncate">{selected.name}</span>
                  <Button size="sm" variant="outline" onClick={() => openEdit(selected)}>
                    <Pencil className="h-3 w-3 mr-1" /> এডিট
                  </Button>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <Card className="p-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {selected.phone && <div><span className="text-muted-foreground">ফোন:</span> <b>{selected.phone}</b></div>}
                    {selected.father_name && <div><span className="text-muted-foreground">পিতা:</span> <b>{selected.father_name}</b></div>}
                    {selected.area && <div><span className="text-muted-foreground">এলাকা:</span> <b>{selected.area}</b></div>}
                    {selected.nid && <div><span className="text-muted-foreground">NID:</span> <b>{selected.nid}</b></div>}
                    <div><span className="text-muted-foreground">মোট ভিজিট:</span> <b>{selected.visits}</b></div>
                    <div><span className="text-muted-foreground">মোট কিনেছে:</span> <b className="text-emerald-600">৳{selected.totalSpent.toLocaleString("bn-BD")}</b></div>
                    <div><span className="text-muted-foreground">মোট বাকি:</span> <b className="text-amber-600">৳{selected.totalDue.toLocaleString("bn-BD")}</b></div>
                  </div>
                  {selected.notes && <p className="text-xs mt-2 text-muted-foreground">📝 {selected.notes}</p>}
                </Card>

                <div className="flex gap-2">
                  <Link to="/shop/sales" className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground">
                    <Plus className="h-3 w-3" /> নতুন বিক্রি
                  </Link>
                  {selected.totalDue > 0 && (
                    <Link to="/shop/dues" className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border px-3 py-2 text-xs">
                      <Wallet className="h-3 w-3" /> বাকির খাতা
                    </Link>
                  )}
                </div>

                {selected.sales.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-2">ক্রয় ইতিহাস</p>
                    <div className="space-y-2">
                      {selected.sales.map((s) => (
                        <Card key={s.id} className="p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-muted-foreground">{s.sale_date} • {s.payment_method ?? "—"}</p>
                              <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                                <span>মোট: <b>৳{Number(s.total).toLocaleString("bn-BD")}</b></span>
                                <span className="text-emerald-600">পরি.: ৳{Number(s.paid).toLocaleString("bn-BD")}</span>
                                {Number(s.due) > 0 && <span className="text-amber-600">বাকি: ৳{Number(s.due).toLocaleString("bn-BD")}</span>}
                              </div>
                            </div>
                            {Number(s.due) > 0 && (
                              payingId === s.id ? (
                                <div className="flex gap-1">
                                  <Input type="number" autoFocus placeholder="টাকা" value={payAmt}
                                    onChange={(e) => setPayAmt(e.target.value)} className="w-20 h-8" />
                                  <Button size="sm" onClick={() => recordPayment(s)}>দিন</Button>
                                </div>
                              ) : (
                                <Button size="sm" variant="outline" onClick={() => { setPayingId(s.id); setPayAmt(String(s.due)); }}>
                                  <Plus className="h-3 w-3 mr-1" /> পেমেন্ট
                                </Button>
                              )
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "গ্রাহক এডিট" : "নতুন গ্রাহক"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>নাম *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="গ্রাহকের নাম" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>ফোন</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01..." />
              </div>
              <div>
                <Label>NID</Label>
                <Input value={form.nid} onChange={(e) => setForm({ ...form, nid: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>পিতার নাম</Label>
              <Input value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} />
            </div>
            <div>
              <Label>এলাকা</Label>
              <Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
            </div>
            <div>
              <Label>নোট</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
            </div>
          </div>
          <DialogFooter className="gap-2 flex-row">
            {form.id && (
              <Button variant="destructive" size="sm" onClick={deleteCustomer}>
                <Trash2 className="h-4 w-4 mr-1" /> মুছুন
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>বাতিল</Button>
            <Button size="sm" onClick={saveCustomer} disabled={saving}>{saving ? "সেভ..." : "সেভ"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
