import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Plus, Wallet, Receipt, TrendingUp, AlertCircle, Trash2, Check, Calendar, Loader2, ChevronLeft, ChevronRight, Printer, Pencil,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { bn, bnTk, type LedgerEntry } from "@/lib/applications";
import { printReceipt } from "@/lib/receipt";
import { AppDialog } from "@/routes/applications";
import type { Application } from "@/lib/applications";

export const Route = createFileRoute("/ledger")({
  head: () => ({
    meta: [
      { title: "দৈনিক হিসাব — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "দৈনিক সেবা, ফি, খরচ ও বকেয়া হিসাব রাখুন এক জায়গায়।" },
      { property: "og:title", content: "দৈনিক হিসাব — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "দৈনিক সেবা, ফি, খরচ ও বকেয়া হিসাব এক জায়গায়।" },
      { property: "og:url", content: "https://uddoktanetwork.com/ledger" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/ledger" }],
  }),
  component: () => <AccountGuard allow="udyokta"><LedgerPage /></AccountGuard>,
});

const QUICK_SERVICES = [
  { label: "জন্মনিবন্ধন (নতুন)", customer: 100, govt: 50 },
  { label: "জন্মনিবন্ধন (সংশোধন)", customer: 150, govt: 100 },
  { label: "NID সংশোধন", customer: 200, govt: 0 },
  { label: "ওয়ারিশ সনদ", customer: 100, govt: 0 },
  { label: "চারিত্রিক সনদ", customer: 50, govt: 0 },
  { label: "ফটোকপি", customer: 5, govt: 0 },
  { label: "প্রিন্ট", customer: 10, govt: 0 },
  { label: "ছবি তোলা", customer: 50, govt: 0 },
  // নতুন সেবা মডিউল
  { label: "পল্লী বিদ্যুৎ বিল কালেকশন", customer: 20, govt: 0 },
  { label: "বিকাশ এজেন্ট ক্যাশ-ইন/আউট", customer: 20, govt: 0 },
  { label: "নগদ এজেন্ট ক্যাশ-ইন/আউট", customer: 20, govt: 0 },
  { label: "রকেট/উপায় এজেন্ট", customer: 20, govt: 0 },
  { label: "পাসপোর্ট আবেদন সহায়তা", customer: 300, govt: 0 },
  { label: "ই-নামজারি / ভূমি সেবা", customer: 200, govt: 1170 },
  { label: "অনলাইন ট্রেড লাইসেন্স", customer: 250, govt: 500 },
  { label: "বিআরটিএ / ড্রাইভিং লাইসেন্স আবেদন", customer: 200, govt: 0 },
  { label: "টিন সার্টিফিকেট", customer: 100, govt: 0 },
];


function todayISO(d = new Date()) {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, "0"); const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function shiftDate(iso: string, days: number) {
  const d = new Date(iso); d.setDate(d.getDate() + days); return todayISO(d);
}

export function LedgerPage({ embedded = false, selectedDate, onDateChange, onChanged }: { embedded?: boolean; selectedDate?: string; onDateChange?: (date: string) => void; onChanged?: () => void } = {}) {
  const { user } = useAuth();
  const [date, setDate] = useState(selectedDate ?? todayISO());
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [openService, setOpenService] = useState(false);
  const [openExpense, setOpenExpense] = useState(false);
  const [editingService, setEditingService] = useState<LedgerEntry | null>(null);
  const [editingExpense, setEditingExpense] = useState<LedgerEntry | null>(null);
  const [editingWork, setEditingWork] = useState<Application | null>(null);

  const editService = async (entry: LedgerEntry) => {
    if (!entry.application_id) { setEditingService(entry); return; }
    const { data, error } = await supabase.from("applications").select("*").eq("id", entry.application_id).single();
    if (error) { toast.error("কাজের তথ্য পাওয়া যায়নি"); return; }
    setEditingWork(data as Application);
  };

  useEffect(() => { if (selectedDate) setDate(selectedDate); }, [selectedDate]);

  const saved = () => { void load(); onChanged?.(); };
  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("ledger_entries")
      .select("*")
      .eq("user_id", user.id)
      .eq("entry_date", date)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setEntries((data ?? []) as LedgerEntry[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user, date]);

  const summary = useMemo(() => {
    let income = 0, govt = 0, expense = 0, due = 0, services = 0;
    for (const e of entries) {
      if (e.kind === "service") {
        income += Number(e.customer_fee) * e.quantity;
        govt += Number(e.govt_fee) * e.quantity;
        services += e.quantity;
        if (!e.paid) due += Number(e.due_amount);
      } else {
        expense += Number(e.expense_amount);
      }
    }
    return { income, govt, expense, due, services, net: income - govt - expense };
  }, [entries]);

  const serviceBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; count: number; income: number; govt: number }>();
    for (const e of entries) {
      if (e.kind !== "service") continue;
      const cur = map.get(e.label) ?? { name: e.label, count: 0, income: 0, govt: 0 };
      cur.count += e.quantity;
      cur.income += Number(e.customer_fee) * e.quantity;
      cur.govt += Number(e.govt_fee) * e.quantity;
      map.set(e.label, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [entries]);

  const removeEntry = async (id: string) => {
    const prev = entries;
    setEntries((p) => p.filter((e) => e.id !== id));
    const { error } = await supabase.from("ledger_entries").delete().eq("id", id);
    if (error) { toast.error(error.message); setEntries(prev); } else onChanged?.();
  };

  const togglePaid = async (e: LedgerEntry) => {
    const newPaid = !e.paid;
    const newDue = newPaid ? 0 : Number(e.customer_fee) * e.quantity;
    const { error } = e.application_id
      ? await supabase.from("applications").update({ paid: newPaid }).eq("id", e.application_id)
      : await supabase.from("ledger_entries").update({ paid: newPaid, due_amount: newDue }).eq("id", e.id);
    if (error) return toast.error(error.message);
    setEntries((p) => p.map((x) => x.id === e.id ? { ...x, paid: newPaid, due_amount: newDue } : x));
    onChanged?.();
  };

  const services = entries.filter((e) => e.kind === "service");
  const expenses = entries.filter((e) => e.kind === "expense");
  const isToday = date === todayISO();

  return (
    <div className="space-y-6">
      {!embedded && <section className="hero-mesh relative rounded-3xl px-5 py-7 shadow-glow sm:px-8 sm:py-10">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15 backdrop-blur">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">দৈনিক হিসাব</h1>
              <p className="mt-0.5 text-sm opacity-90">সেবা, ফি, খরচ ও বকেয়া এক জায়গায়</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-primary-foreground/15 p-1 backdrop-blur">
              <button onClick={() => setDate(shiftDate(date, -1))} className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-primary-foreground/20">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 px-3 text-sm font-semibold">
                <Calendar className="h-4 w-4" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-transparent text-sm font-semibold outline-none [color-scheme:dark]"
                />
              </div>
              <button onClick={() => setDate(shiftDate(date, 1))} className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-primary-foreground/20">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {!isToday && (
              <Button variant="secondary" size="sm" onClick={() => setDate(todayISO())} className="h-9">
                আজ
              </Button>
            )}
          </div>
        </div>
      </section>}

      {/* Quick action buttons — large, prominent, easy to tap */}
      <div className="flex flex-wrap gap-2">
        <Dialog open={openService} onOpenChange={setOpenService}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> নতুন সেবা যোগ</Button>
          </DialogTrigger>
          <ServiceDialog onClose={() => setOpenService(false)} onSaved={saved} date={date} />
        </Dialog>
        <Dialog open={openExpense} onOpenChange={setOpenExpense}>
          <DialogTrigger asChild>
            <Button variant="outline" className="gap-2"><Wallet className="h-4 w-4" /> নতুন খরচ যোগ</Button>
          </DialogTrigger>
          <ExpenseDialog onClose={() => setOpenExpense(false)} onSaved={saved} date={date} />
        </Dialog>
      </div>

      {!embedded && <>
      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile label="মোট আয়" value={bnTk(summary.income)} icon={<TrendingUp className="h-4 w-4" />} tone="emerald" />
        <SummaryTile label="সরকারি ফি" value={bnTk(summary.govt)} icon={<Receipt className="h-4 w-4" />} tone="indigo" />
        <SummaryTile label="খরচ" value={bnTk(summary.expense)} icon={<Wallet className="h-4 w-4" />} tone="amber" />
        <SummaryTile label="বকেয়া" value={bnTk(summary.due)} icon={<AlertCircle className="h-4 w-4" />} tone="rose" />
      </div>

      <div className="card-premium p-4 sm:p-5">
        <div className="text-xs text-muted-foreground">নিট আয় (আজ)</div>
        <div className="mt-0.5 text-2xl font-bold sm:text-3xl">{bnTk(summary.net)}</div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          {bn(summary.services)} টি সেবা · আয় {bnTk(summary.income)} − সরকারি ফি {bnTk(summary.govt)} − খরচ {bnTk(summary.expense)}
        </div>
      </div>

      {serviceBreakdown.length > 0 && (
        <div className="card-premium overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <div className="text-sm font-semibold">আজকের সেবা ব্রেকডাউন</div>
            <div className="text-[11px] text-muted-foreground">{bn(serviceBreakdown.length)} ধরনের সেবা</div>
          </div>
          <div className="divide-y divide-border">
            {serviceBreakdown.map((s) => (
              <div key={s.name} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</div>
                <div className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {bn(s.count)} বার
                </div>
                <div className="shrink-0 text-right text-xs">
                  <div className="font-mono font-semibold">{bnTk(s.income)}</div>
                  {s.govt > 0 && <div className="text-[10px] text-muted-foreground">সরকারি {bnTk(s.govt)}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      </>}
      <Tabs defaultValue="services" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="services">সেবা ({bn(services.length)})</TabsTrigger>
          <TabsTrigger value="expenses">খরচ ({bn(expenses.length)})</TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="mt-4 space-y-2">
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : services.length === 0 ? (
            <EmptyState text="এই দিনে কোনো সেবা যোগ করা হয়নি" />
          ) : (
            services.map((e) => (
              <div key={e.id} className="card-premium flex items-center gap-3 p-3.5 sm:p-4 animate-fade-in">
                <div className="icon-tile h-10 w-10 shrink-0"><Receipt className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 truncate text-sm font-semibold">
                    {e.label}
                    {e.quantity > 1 && <span className="text-xs text-muted-foreground">× {bn(e.quantity)}</span>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    {e.customer_name && <span>{e.customer_name}</span>}
                    {e.customer_phone && <span>· {e.customer_phone}</span>}
                    <span>· {bnTk(Number(e.customer_fee) * e.quantity)}</span>
                    {Number(e.govt_fee) > 0 && <span>· সরকারি {bnTk(Number(e.govt_fee) * e.quantity)}</span>}
                  </div>
                </div>
                <button
                  onClick={() => togglePaid(e)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    e.paid ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                  }`}
                  title={e.paid ? "পরিশোধিত — ক্লিক করে বকেয়া করুন" : "বকেয়া — ক্লিক করে পরিশোধিত করুন"}
                >
                  {e.paid ? "✓ পরিশোধিত" : `বকেয়া ${bnTk(Number(e.due_amount))}`}
                </button>
                <button onClick={() => printReceipt(e)} className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="রসিদ প্রিন্ট (QR সহ)">
                  <Printer className="h-4 w-4" />
                </button>
                <button onClick={() => editService(e)} className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="এডিট">
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => removeEntry(e.id)} className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="expenses" className="mt-4 space-y-2">
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : expenses.length === 0 ? (
            <EmptyState text="এই দিনে কোনো খরচ যোগ করা হয়নি" />
          ) : (
            expenses.map((e) => (
              <div key={e.id} className="card-premium flex items-center gap-3 p-3.5 sm:p-4 animate-fade-in">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Wallet className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{e.label}</div>
                  {e.notes && <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{e.notes}</div>}
                </div>
                <div className="shrink-0 text-sm font-bold text-amber-600 dark:text-amber-400">−{bnTk(Number(e.expense_amount))}</div>
                <button onClick={() => setEditingExpense(e)} className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="এডিট">
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => removeEntry(e.id)} className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Edit dialogs */}
      <Dialog open={!!editingWork} onOpenChange={(v) => !v && setEditingWork(null)}>
        {editingWork && <AppDialog editing={editingWork} onClose={() => setEditingWork(null)} onSaved={saved} />}
      </Dialog>
      <Dialog open={!!editingService} onOpenChange={(v) => !v && setEditingService(null)}>
        {editingService && (
          <ServiceDialog
            onClose={() => setEditingService(null)}
            onSaved={saved}
            date={date}
            editing={editingService}
          />
        )}
      </Dialog>
      <Dialog open={!!editingExpense} onOpenChange={(v) => !v && setEditingExpense(null)}>
        {editingExpense && (
          <ExpenseDialog
            onClose={() => setEditingExpense(null)}
            onSaved={saved}
            date={date}
            editing={editingExpense}
          />
        )}
      </Dialog>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border/70 p-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function SummaryTile({ label, value, icon, tone }: {
  label: string; value: string; icon: React.ReactNode;
  tone: "emerald" | "indigo" | "amber" | "rose";
}) {
  const map: Record<string, string> = {
    emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    indigo: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    amber: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    rose: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  };
  return (
    <div className="stat-tile">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[11px] text-muted-foreground">{label}</div>
          <div className="mt-0.5 truncate font-mono text-lg font-bold sm:text-xl">{value}</div>
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${map[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}

export function ServiceDialog({ onClose, onSaved, date, editing }: { onClose: () => void; onSaved: () => void; date: string; editing?: LedgerEntry }) {
  const { user } = useAuth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const initDt = editing?.created_at ? new Date(editing.created_at) : new Date();
  const [entryDate, setEntryDate] = useState(editing?.entry_date ?? date);
  const [entryTime, setEntryTime] = useState(`${pad(initDt.getHours())}:${pad(initDt.getMinutes())}`);
  const [label, setLabel] = useState(editing?.label ?? "");
  const [qty, setQty] = useState(editing?.quantity ?? 1);
  const [customer, setCustomer] = useState(Number(editing?.customer_fee ?? 0));
  const [govt, setGovt] = useState(Number(editing?.govt_fee ?? 0));
  const [name, setName] = useState(editing?.customer_name ?? "");
  const [phone, setPhone] = useState(editing?.customer_phone ?? "");
  const [paid, setPaid] = useState(editing?.paid ?? true);
  const [saving, setSaving] = useState(false);

  const pickQuick = (s: typeof QUICK_SERVICES[number]) => {
    setLabel(s.label); setCustomer(s.customer); setGovt(s.govt);
  };

  const buildCreatedAt = () => {
    if (!entryDate) return undefined;
    const [yy, mm, dd] = entryDate.split("-").map(Number);
    const [hh, mi] = (entryTime || "00:00").split(":").map(Number);
    return new Date(yy, (mm || 1) - 1, dd || 1, hh || 0, mi || 0, 0, 0).toISOString();
  };

  const save = async () => {
    if (!user) return;
    if (!label.trim()) return toast.error("সেবার নাম লিখুন");
    setSaving(true);
    const due = paid ? 0 : customer * qty;
    const createdAtIso = buildCreatedAt();
    const payload = {
      entry_date: entryDate,
      label: label.trim(),
      quantity: qty,
      customer_fee: customer,
      govt_fee: govt,
      customer_name: name.trim() || null,
      customer_phone: phone.trim() || null,
      paid, due_amount: due,
      ...(createdAtIso ? { created_at: createdAtIso } : {}),
    };
    const { error } = editing?.application_id
      ? await supabase.from("applications").update({ customer_fee: customer * qty, govt_fee: govt * qty, applicant_name: name.trim() || editing.customer_name || "গ্রাহক", applicant_phone: phone.trim() || null, paid, ...(createdAtIso ? { created_at: createdAtIso } : {}) }).eq("id", editing.application_id)
      : editing
        ? await supabase.from("ledger_entries").update(payload).eq("id", editing.id)
        : await supabase.from("ledger_entries").insert({ ...payload, user_id: user.id, kind: "service" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(editing ? "আপডেট হয়েছে" : "সেবা যোগ হয়েছে");
    onSaved(); onClose();
  };

  return (
    <DialogContent className="max-w-md">
      <DialogHeader><DialogTitle>{editing ? "সেবা এডিট করুন" : "সেবা যোগ করুন"}</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>তারিখ ও সময় *</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
            <Input type="time" value={entryTime} onChange={(e) => setEntryTime(e.target.value)} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">পেছনের বা ভবিষ্যতের যেকোনো তারিখ-সময় নির্বাচন করতে পারেন</p>
        </div>
        {!editing && (
          <div>
            <Label className="mb-1.5 block text-xs">দ্রুত নির্বাচন</Label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SERVICES.map((s) => (
                <button key={s.label} type="button" onClick={() => pickQuick(s)}
                  className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs hover:border-primary hover:bg-primary/10">
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <Label>সেবার নাম *</Label>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="যেমন: জন্মনিবন্ধন" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <Label>পরিমাণ</Label>
            <Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
          </div>
          <div>
            <Label>গ্রাহক ফি</Label>
            <Input type="number" min={0} value={customer} onChange={(e) => setCustomer(Number(e.target.value) || 0)} />
          </div>
          <div>
            <Label>সরকারি ফি</Label>
            <Input type="number" min={0} value={govt} onChange={(e) => setGovt(Number(e.target.value) || 0)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>গ্রাহকের নাম</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ঐচ্ছিক" />
          </div>
          <div>
            <Label>মোবাইল</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="ঐচ্ছিক" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
          <div>
            <div className="text-sm font-semibold">পরিশোধিত</div>
            <div className="text-[11px] text-muted-foreground">আনচেক করলে বকেয়ায় যোগ হবে</div>
          </div>
          <Switch checked={paid} onCheckedChange={setPaid} />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>বাতিল</Button>
        <Button onClick={save} disabled={saving} className="gap-1">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} সংরক্ষণ
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function ExpenseDialog({ onClose, onSaved, date, editing }: { onClose: () => void; onSaved: () => void; date: string; editing?: LedgerEntry }) {
  const { user } = useAuth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const initDt = editing?.created_at ? new Date(editing.created_at) : new Date();
  const [entryDate, setEntryDate] = useState(editing?.entry_date ?? date);
  const [entryTime, setEntryTime] = useState(`${pad(initDt.getHours())}:${pad(initDt.getMinutes())}`);
  const [label, setLabel] = useState(editing?.label ?? "");
  const [amount, setAmount] = useState(Number(editing?.expense_amount ?? 0));
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user) return;
    if (!label.trim() || amount <= 0) return toast.error("খরচের নাম ও পরিমাণ দিন");
    setSaving(true);
    let createdAtIso: string | undefined;
    if (entryDate) {
      const [yy, mm, dd] = entryDate.split("-").map(Number);
      const [hh, mi] = (entryTime || "00:00").split(":").map(Number);
      createdAtIso = new Date(yy, (mm || 1) - 1, dd || 1, hh || 0, mi || 0, 0, 0).toISOString();
    }
    const payload = {
      entry_date: entryDate,
      label: label.trim(),
      expense_amount: amount,
      notes: notes.trim() || null,
      ...(createdAtIso ? { created_at: createdAtIso } : {}),
    };
    const { error } = editing
      ? await supabase.from("ledger_entries").update(payload).eq("id", editing.id)
      : await supabase.from("ledger_entries").insert({ ...payload, user_id: user.id, kind: "expense", paid: true });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(editing ? "আপডেট হয়েছে" : "খরচ যোগ হয়েছে");
    onSaved(); onClose();
  };

  return (
    <DialogContent className="max-w-md">
      <DialogHeader><DialogTitle>{editing ? "খরচ এডিট করুন" : "খরচ যোগ করুন"}</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>তারিখ ও সময় *</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
            <Input type="time" value={entryTime} onChange={(e) => setEntryTime(e.target.value)} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">পেছনের বা ভবিষ্যতের যেকোনো তারিখ-সময় নির্বাচন করতে পারেন</p>
        </div>
        {!editing && (
          <div>
            <Label className="mb-1.5 block text-xs">দ্রুত নির্বাচন</Label>
            <div className="flex flex-wrap gap-1.5">
              {["কাগজ", "কালি", "বিদ্যুৎ বিল", "ইন্টারনেট", "যাতায়াত", "অন্যান্য"].map((q) => (
                <button key={q} type="button" onClick={() => setLabel(q)}
                  className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs hover:border-primary hover:bg-primary/10">
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <Label>খরচের নাম *</Label>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="যেমন: A4 কাগজ" />
        </div>
        <div>
          <Label>পরিমাণ (৳) *</Label>
          <Input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
        </div>
        <div>
          <Label>মন্তব্য</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ঐচ্ছিক" />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>বাতিল</Button>
        <Button onClick={save} disabled={saving} className="gap-1">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} সংরক্ষণ
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
