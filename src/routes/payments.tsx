import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Wallet, Plus, Trash2, Loader2, Receipt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { confirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { installmentStore, type Installment } from "@/lib/installment-store";

import { formatBnDate } from "@/lib/utils";
export const Route = createFileRoute("/payments")({
  component: PaymentsPage,
  head: () => ({ meta: [
    { title: "পেমেন্ট ট্র্যাকিং | উদ্যোক্তা নেটওয়ার্ক" },
    { name: "description", content: "কিস্তি ও আংশিক পরিশোধ রেকর্ড" },
  ]}),
});

type Ledger = {
  id: string;
  label: string;
  customer_name: string | null;
  customer_fee: number;
  quantity: number;
  due_amount: number;
  paid: boolean;
  entry_date: string;
};

function PaymentsPage() {
  const [rows, setRows] = useState<Ledger[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>("");
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [draft, setDraft] = useState<{ amount: string; date: string; method: Installment["method"]; note: string }>({
    amount: "", date: new Date().toISOString().slice(0, 10), method: "cash", note: "",
  });

  const reload = async () => {
    setLoading(true);
    const { data } = await supabase.from("ledger_entries")
      .select("id,label,customer_name,customer_fee,quantity,due_amount,paid,entry_date")
      .eq("kind", "service")
      .gt("due_amount", 0)
      .order("entry_date", { ascending: false })
      .limit(200);
    setRows((data as Ledger[]) || []);
    setLoading(false);
  };
  useEffect(() => { reload(); }, []);
  useEffect(() => { if (selectedId) setInstallments(installmentStore.forLedger(selectedId)); }, [selectedId]);

  const selected = useMemo(() => rows.find((r) => r.id === selectedId), [rows, selectedId]);
  const totalPaid = useMemo(() => installments.reduce((s, i) => s + Number(i.amount || 0), 0), [installments]);
  const totalAmount = selected ? Number(selected.customer_fee) * Number(selected.quantity) : 0;
  const remaining = selected ? Math.max(0, Number(selected.due_amount) - totalPaid) : 0;

  const addInstallment = async () => {
    if (!selected) return toast.error("একটি এন্ট্রি নির্বাচন করুন");
    const amt = Number(draft.amount);
    if (!amt || amt <= 0) return toast.error("সঠিক পরিমাণ দিন");

    installmentStore.add({ ledgerId: selected.id, amount: amt, date: draft.date, method: draft.method, note: draft.note });
    setInstallments(installmentStore.forLedger(selected.id));

    // If now fully paid, mark ledger row paid + due_amount = 0
    const newPaidTotal = totalPaid + amt;
    const newRemaining = Math.max(0, Number(selected.due_amount) - amt);
    const updates: any = { due_amount: newRemaining };
    if (newRemaining === 0) updates.paid = true;
    const { error } = await supabase.from("ledger_entries").update(updates).eq("id", selected.id);
    if (error) toast.error(error.message);
    else toast.success(`${amt}৳ যোগ হয়েছে — মোট পরিশোধ ${newPaidTotal}৳`);

    setDraft({ ...draft, amount: "", note: "" });
    await reload();
  };

  const removeInstallment = async (id: string) => {
    if (!(await confirm({ title: "এই কিস্তি মুছবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    installmentStore.remove(id);
    if (selectedId) setInstallments(installmentStore.forLedger(selectedId));
    toast.success("মুছে ফেলা হয়েছে");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Wallet className="h-6 w-6" /></div>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">পেমেন্ট ট্র্যাকিং</h1>
          <p className="text-xs text-muted-foreground">কিস্তি ও আংশিক পরিশোধ রেকর্ড</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-3 font-semibold">বকেয়া এন্ট্রি ({rows.length})</h2>
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} title="কোনো বকেয়া নেই" description="সব হিসাব এন্ট্রি পরিশোধ হয়েছে" />
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedId(r.id)}
                className={`block w-full rounded-lg border p-3 text-left transition ${selectedId === r.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{r.label}</div>
                    <div className="text-xs text-muted-foreground">{r.customer_name || "—"} • {formatBnDate(r.entry_date)}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-bold text-destructive">{Number(r.due_amount).toFixed(0)}৳</div>
                    <div className="text-[10px] text-muted-foreground">বকেয়া</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 shadow-card sm:p-6">
          <h2 className="mb-1 font-semibold">{selected.label}</h2>
          <div className="mb-4 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-background p-2"><div className="font-bold">{totalAmount.toFixed(0)}৳</div><div className="text-muted-foreground">মোট</div></div>
            <div className="rounded-lg bg-background p-2"><div className="font-bold text-emerald-600">{totalPaid.toFixed(0)}৳</div><div className="text-muted-foreground">পরিশোধিত</div></div>
            <div className="rounded-lg bg-background p-2"><div className="font-bold text-destructive">{remaining.toFixed(0)}৳</div><div className="text-muted-foreground">বাকি</div></div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><Label>পরিমাণ</Label><Input type="number" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="৳" /></div>
            <div><Label>তারিখ</Label><Input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></div>
            <div>
              <Label>মাধ্যম</Label>
              <Select value={draft.method as string} onValueChange={(v) => setDraft({ ...draft, method: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">নগদ</SelectItem>
                  <SelectItem value="bkash">বিকাশ</SelectItem>
                  <SelectItem value="nagad">নগদ</SelectItem>
                  <SelectItem value="rocket">রকেট</SelectItem>
                  <SelectItem value="bank">ব্যাংক</SelectItem>
                  <SelectItem value="other">অন্যান্য</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>নোট</Label><Input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></div>
          </div>
          <Button onClick={addInstallment}><Plus className="mr-1 h-4 w-4" /> কিস্তি যোগ করুন</Button>

          <div className="mt-4">
            <h3 className="mb-2 text-sm font-medium">কিস্তির ইতিহাস</h3>
            {installments.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">কোনো কিস্তি রেকর্ড নেই</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border bg-background">
                {installments.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <span className="font-bold">{i.amount}৳</span>
                      <span className="ml-2 text-xs text-muted-foreground">{i.date} • {i.method}</span>
                      {i.note && <div className="text-xs text-muted-foreground">{i.note}</div>}
                    </div>
                    <button onClick={() => removeInstallment(i.id)} className="rounded p-1 text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
