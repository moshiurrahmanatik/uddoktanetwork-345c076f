import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Phone, Calendar, ShoppingCart, Wallet, ArrowRight, Plus } from "lucide-react";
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

type CustomerAgg = {
  key: string;
  name: string;
  phone: string | null;
  visits: number;
  totalSpent: number;
  totalDue: number;
  lastDate: string;
  sales: Sale[];
};

function CustomersPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<CustomerAgg | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmt, setPayAmt] = useState("");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("shop_sales")
      .select("id,sale_date,customer_name,customer_phone,total,paid,due,payment_method,notes")
      .order("sale_date", { ascending: false })
      .limit(2000);
    if (error) toast.error(error.message);
    setSales((data ?? []) as Sale[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const customers = useMemo<CustomerAgg[]>(() => {
    const map = new Map<string, CustomerAgg>();
    for (const s of sales) {
      const phone = (s.customer_phone ?? "").trim();
      const name = (s.customer_name ?? "").trim();
      if (!phone && !name) continue;
      const key = phone || `name:${name.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.visits += 1;
        existing.totalSpent += Number(s.total || 0);
        existing.totalDue += Number(s.due || 0);
        if (s.sale_date > existing.lastDate) existing.lastDate = s.sale_date;
        if (!existing.name && name) existing.name = name;
        existing.sales.push(s);
      } else {
        map.set(key, {
          key,
          name: name || "অজ্ঞাত",
          phone: phone || null,
          visits: 1,
          totalSpent: Number(s.total || 0),
          totalDue: Number(s.due || 0),
          lastDate: s.sale_date,
          sales: [s],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  }, [sales]);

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

  const recordPayment = async (sale: Sale) => {
    const amt = Number(payAmt);
    if (!amt || amt <= 0) return toast.error("সঠিক পরিমাণ দিন");
    if (amt > Number(sale.due)) return toast.error("বাকির চেয়ে বেশি দেওয়া যাবে না");
    const newPaid = Number(sale.paid) + amt;
    const newDue = Number(sale.due) - amt;
    const { error } = await supabase
      .from("shop_sales")
      .update({ paid: newPaid, due: newDue })
      .eq("id", sale.id);
    if (error) return toast.error(error.message);
    toast.success("পেমেন্ট রেকর্ড হয়েছে");
    setPayingId(null);
    setPayAmt("");
    await load();
    // refresh selected from updated sales
    setSelected((prev) => {
      if (!prev) return prev;
      const refreshed = customers.find((c) => c.key === prev.key);
      return refreshed ?? prev;
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="h-6 w-6" /> গ্রাহক</h1>
        <p className="text-sm text-muted-foreground">আপনার দোকানের গ্রাহকদের তালিকা</p>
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
          কোনো গ্রাহক পাওয়া যায়নি। বিক্রয় তৈরির সময় গ্রাহকের নাম/ফোন যোগ করুন।
          <div className="mt-3">
            <Link to="/shop/sales" className="text-primary underline text-xs">নতুন বিক্রি করুন</Link>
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
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />শেষ: {c.lastDate}</span>
                    <span className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" />{c.visits} বার</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    <span className="text-emerald-600">কিনেছে: ৳{c.totalSpent.toLocaleString("bn-BD")}</span>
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
                <DialogTitle>{selected.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <Card className="p-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {selected.phone && <div><span className="text-muted-foreground">ফোন:</span> <b>{selected.phone}</b></div>}
                    <div><span className="text-muted-foreground">মোট ভিজিট:</span> <b>{selected.visits}</b></div>
                    <div><span className="text-muted-foreground">মোট কিনেছে:</span> <b className="text-emerald-600">৳{selected.totalSpent.toLocaleString("bn-BD")}</b></div>
                    <div><span className="text-muted-foreground">মোট বাকি:</span> <b className="text-amber-600">৳{selected.totalDue.toLocaleString("bn-BD")}</b></div>
                  </div>
                </Card>

                <div className="flex gap-2">
                  <Link
                    to="/shop/sales"
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground"
                  >
                    <Plus className="h-3 w-3" /> নতুন বিক্রি
                  </Link>
                  {selected.totalDue > 0 && (
                    <Link
                      to="/shop/dues"
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border px-3 py-2 text-xs"
                    >
                      <Wallet className="h-3 w-3" /> বাকির খাতা
                    </Link>
                  )}
                </div>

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
                                <Input
                                  type="number"
                                  autoFocus
                                  placeholder="টাকা"
                                  value={payAmt}
                                  onChange={(e) => setPayAmt(e.target.value)}
                                  className="w-20 h-8"
                                />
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
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
