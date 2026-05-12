import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, TrendingDown } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/shop/expenses")({
  head: () => ({ meta: [{ title: "খরচের হিসাব — দোকান" }] }),
  component: ExpensesPage,
});

type Expense = { id: string; expense_date: string; category: string; amount: number; description: string | null };

const CATEGORIES = ["ভাড়া", "বিদ্যুৎ", "ইন্টারনেট", "বেতন", "যাতায়াত", "কেনাকাটা", "সাপ্লাইয়ার পেমেন্ট", "অন্যান্য"];

function ExpensesPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Expense[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("shop_expenses").select("*").order("expense_date", { ascending: false }).limit(200);
    setItems((data as Expense[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const remove = async (id: string) => {
    if (!confirm("মুছবেন?")) return;
    const { error } = await supabase.from("shop_expenses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  const monthTotal = items
    .filter((e) => e.expense_date.startsWith(new Date().toISOString().slice(0, 7)))
    .reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">খরচের হিসাব</h1>
          <p className="text-sm text-muted-foreground">এই মাসে: <b>৳{monthTotal.toLocaleString("bn-BD")}</b></p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-1" /> খরচ</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>নতুন খরচ</DialogTitle></DialogHeader>
            <ExpenseForm userId={user?.id ?? ""} onSaved={() => { setOpen(false); load(); }} />
          </DialogContent>
        </Dialog>
      </div>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <div className="space-y-2">
          {items.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কোনো খরচ নেই।</p>}
          {items.map((e) => (
            <Card key={e.id} className="p-3 flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <TrendingDown className="h-4 w-4 text-rose-500" />
                  <p className="font-semibold">{e.category}</p>
                </div>
                {e.description && <p className="text-sm text-muted-foreground">{e.description}</p>}
                <p className="text-xs text-muted-foreground">{e.expense_date}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-rose-600">৳{Number(e.amount).toLocaleString("bn-BD")}</p>
                <Button size="icon" variant="ghost" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ExpenseForm({ userId, onSaved }: { userId: string; onSaved: () => void }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!amount || Number(amount) <= 0) return toast.error("পরিমাণ দিন");
    setBusy(true);
    const { error } = await supabase.from("shop_expenses").insert({
      user_id: userId, expense_date: date, category, amount: Number(amount), description: desc.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("সংরক্ষিত"); onSaved();
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs font-medium">তারিখ</label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div>
        <label className="text-xs font-medium">ক্যাটাগরি</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 rounded-md border bg-background px-2 text-sm">
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="text-xs font-medium">পরিমাণ (৳)</label>
        <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div>
        <label className="text-xs font-medium">বর্ণনা</label>
        <Input value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
    </div>
  );
}
