import { createFileRoute } from "@tanstack/react-router";
import { AccountGate } from "@/components/AccountGate";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Wallet, Phone, Calendar, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/shop/dues")({
  head: () => ({
    meta: [
      { title: "বাকির খাতা — দোকান হিসাব" },
      { name: "description", content: "গ্রাহকদের বাকি ও পরিশোধ ট্র্যাক করুন।" },
    ],
  }),
  component: () => (<AccountGate allow="shop"><DuesPage /></AccountGate>),
});

type Sale = {
  id: string;
  sale_date: string;
  customer_name: string | null;
  customer_phone: string | null;
  total: number;
  paid: number;
  due: number;
  notes: string | null;
};

function DuesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState("");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("shop_sales")
      .select("id,sale_date,customer_name,customer_phone,total,paid,due,notes")
      .gt("due", 0)
      .order("sale_date", { ascending: false });
    if (error) toast.error(error.message);
    setSales((data ?? []) as Sale[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return sales;
    return sales.filter(r =>
      (r.customer_name ?? "").toLowerCase().includes(s) ||
      (r.customer_phone ?? "").toLowerCase().includes(s)
    );
  }, [sales, q]);

  const totalDue = filtered.reduce((sum, r) => sum + Number(r.due || 0), 0);

  const recordPayment = async (sale: Sale) => {
    const amt = Number(payAmt);
    if (!amt || amt <= 0) { toast.error("সঠিক পরিমাণ দিন"); return; }
    if (amt > Number(sale.due)) { toast.error("বাকির চেয়ে বেশি দেওয়া যাবে না"); return; }
    const newPaid = Number(sale.paid) + amt;
    const newDue = Number(sale.due) - amt;
    const { error } = await supabase
      .from("shop_sales")
      .update({ paid: newPaid, due: newDue })
      .eq("id", sale.id);
    if (error) { toast.error(error.message); return; }
    toast.success("পেমেন্ট রেকর্ড হয়েছে");
    setPayingId(null);
    setPayAmt("");
    load();
  };
  const saveNotes = async (id: string) => {
    const { error } = await supabase.from("shop_sales").update({ notes: editNotes.trim() || null }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("নোট সংরক্ষিত"); setEditId(null); setEditNotes(""); load();
  };


  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Wallet className="h-6 w-6" /> বাকির খাতা</h1>
        <p className="text-sm text-muted-foreground">গ্রাহকদের অপরিশোধিত বিক্রয়সমূহ</p>
      </div>

      <Card className="p-4 bg-gradient-to-br from-amber-500/10 to-amber-500/5">
        <p className="text-sm text-muted-foreground">মোট বাকি</p>
        <p className="text-3xl font-bold text-amber-600">৳ {totalDue.toLocaleString("bn-BD")}</p>
        <p className="text-xs text-muted-foreground mt-1">{filtered.length} টি বিক্রয়</p>
      </Card>

      <Input placeholder="গ্রাহকের নাম বা ফোন দিয়ে খুঁজুন..." value={q} onChange={(e) => setQ(e.target.value)} />

      {loading ? (
        <p className="text-sm text-muted-foreground">লোড হচ্ছে...</p>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">কোনো বাকি নেই</Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((s) => (
            <Card key={s.id} className="p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{s.customer_name || "অজ্ঞাত গ্রাহক"}</p>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-1">
                    {s.customer_phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{s.customer_phone}</span>}
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{s.sale_date}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    <span>মোট: <b>৳{Number(s.total).toLocaleString("bn-BD")}</b></span>
                    <span className="text-emerald-600">পরিশোধ: ৳{Number(s.paid).toLocaleString("bn-BD")}</span>
                    <span className="text-amber-600 font-bold">বাকি: ৳{Number(s.due).toLocaleString("bn-BD")}</span>
                  </div>
                </div>
                <div>
                  {payingId === s.id ? (
                    <div className="flex gap-1">
                      <Input
                        type="number"
                        autoFocus
                        placeholder="টাকা"
                        value={payAmt}
                        onChange={(e) => setPayAmt(e.target.value)}
                        className="w-24 h-9"
                      />
                      <Button size="sm" onClick={() => recordPayment(s)}>দিন</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setPayingId(null); setPayAmt(""); }}>×</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => { setPayingId(s.id); setPayAmt(String(s.due)); }}>
                      <Plus className="h-3 w-3 mr-1" /> পেমেন্ট
                    </Button>
                  )}
                </div>
              </div>
              {editId === s.id ? (
                <div className="mt-2 flex gap-1">
                  <Input value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="নোট" className="h-8 text-xs" />
                  <Button size="sm" onClick={() => saveNotes(s.id)}>সেভ</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setEditId(null); setEditNotes(""); }}>×</Button>
                </div>
              ) : (
                <button type="button" className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => { setEditId(s.id); setEditNotes(s.notes ?? ""); }}>
                  <Pencil className="h-3 w-3" /> {s.notes ? s.notes : "নোট যোগ করুন"}
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
