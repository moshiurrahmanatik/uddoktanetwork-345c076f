import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountGuard } from "@/components/AccountGuard";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ChevronLeft, ChevronRight, ArrowDownCircle, ArrowUpCircle, Wallet, ClipboardCheck,
  Trash2, Plus, CheckCircle2, Clock, AlertTriangle, Phone, BookOpen,
} from "lucide-react";
import {
  bn, bnTk, APP_TYPES, APP_TYPE_LABEL, STATUS_FLOW, STATUS_LABEL,
  type Application, type AppStatus, type LedgerEntry,
} from "@/lib/applications";

export const Route = createFileRoute("/hub")({
  validateSearch: (s: Record<string, unknown>) => ({
    tab: typeof s.tab === "string" ? s.tab : undefined,
  }),
  head: () => ({
    meta: [
      { title: "দৈনিক খাতা — আজকের আয়, খরচ ও কাজের হিসাব" },
      { name: "description", content: "প্রতিদিনের আয়, খরচ, লাভ, বকেয়া আর গ্রাহকের কাজের অগ্রগতি এক পাতায়।" },
      { property: "og:title", content: "দৈনিক খাতা — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "দিনের আয়-ব্যয় ও কাজের হিসাব সহজে রাখুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <AccountGuard allow="udyokta"><KhataPage /></AccountGuard>,
});

const EXPENSE_CATS = ["দোকান ভাড়া", "বিদ্যুৎ", "কাগজ-কালি", "ইন্টারনেট", "বেতন", "নাস্তা", "যাতায়াত", "অন্যান্য"];
const PAY = ["নগদ", "বিকাশ", "নগদ অ্যাপ", "রকেট", "বাকি"];
const DONE: AppStatus[] = ["approved", "delivered"];

const iso = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const shift = (s: string, n: number) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const bnDay = (s: string) => new Date(s + "T00:00:00").toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long" });
const income = (e: LedgerEntry) => (e.kind === "expense" ? 0 : Number(e.customer_fee) || 0);
const cost = (e: LedgerEntry) => (e.kind === "expense" ? Number(e.expense_amount) || 0 : Number(e.govt_fee) || 0);

function KhataPage() {
  const { user } = useAuth();
  const today = iso(new Date());
  const [day, setDay] = useState(today);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"in" | "out" | "work">("in");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const from = shift(day, -6);
    const [l, a] = await Promise.all([
      supabase.from("ledger_entries").select("*").eq("user_id", user.id).gte("entry_date", from).lte("entry_date", day).order("created_at", { ascending: false }).limit(1000),
      supabase.from("applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(300),
    ]);
    setEntries((l.data ?? []) as LedgerEntry[]);
    setApps((a.data ?? []) as Application[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, [user, day]);

  const dayEntries = entries.filter((e) => e.entry_date === day);
  const stats = useMemo(() => {
    const inc = dayEntries.reduce((s, e) => s + income(e), 0);
    const exp = dayEntries.reduce((s, e) => s + cost(e), 0);
    const due = dayEntries.reduce((s, e) => s + (Number(e.due_amount) || 0), 0);
    return { inc, exp, profit: inc - exp, due, cash: inc - due };
  }, [dayEntries]);

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = shift(day, i - 6);
    const es = entries.filter((e) => e.entry_date === d);
    const inc = es.reduce((s, e) => s + income(e), 0);
    const exp = es.reduce((s, e) => s + cost(e), 0);
    return { d, inc, exp };
  }), [entries, day]);
  const maxW = Math.max(1, ...week.map((w) => Math.max(w.inc, w.exp)));

  const pending = apps.filter((a) => !DONE.includes(a.status as AppStatus));
  const doneToday = apps.filter((a) => DONE.includes(a.status as AppStatus) && a.updated_at?.slice(0, 10) === day).length;
  const newToday = apps.filter((a) => a.created_at.slice(0, 10) === day).length;

  const advance = async (a: Application) => {
    const i = STATUS_FLOW.indexOf(a.status as AppStatus);
    const next = STATUS_FLOW[Math.min(i + 1, STATUS_FLOW.length - 1)];
    const { error } = await supabase.from("applications").update({ status: next }).eq("id", a.id);
    if (error) return toast.error(error.message);
    toast.success(`${a.applicant_name}: ${STATUS_LABEL[next]}`);
    load();
  };
  const del = async (id: string) => {
    if (!confirm("এই হিসাবটি মুছবেন?")) return;
    const { error } = await supabase.from("ledger_entries").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      {/* Header + date */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground"><BookOpen className="size-5" /></div>
          <div>
            <h1 className="text-2xl font-bold">দৈনিক খাতা</h1>
            <p className="text-sm text-muted-foreground">{bnDay(day)}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-full border bg-card p-1">
          <Button size="icon" variant="ghost" className="rounded-full" onClick={() => setDay(shift(day, -1))}><ChevronLeft className="size-4" /></Button>
          <input type="date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} className="bg-transparent px-2 text-sm outline-none" />
          <Button size="icon" variant="ghost" className="rounded-full" disabled={day >= today} onClick={() => setDay(shift(day, 1))}><ChevronRight className="size-4" /></Button>
          {day !== today && <Button size="sm" variant="secondary" className="rounded-full" onClick={() => setDay(today)}>আজ</Button>}
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="আয়" value={bnTk(stats.inc)} icon={ArrowDownCircle} tone="text-primary" />
        <Stat label="খরচ" value={bnTk(stats.exp)} icon={ArrowUpCircle} tone="text-destructive" />
        <Stat label="নিট লাভ" value={bnTk(stats.profit)} icon={Wallet} tone={stats.profit >= 0 ? "text-primary" : "text-destructive"} big />
        <Stat label="বাকি পাওনা" value={bnTk(stats.due)} icon={AlertTriangle} tone="text-muted-foreground" sub={`হাতে এসেছে ${bnTk(stats.cash)}`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {/* Quick entry */}
          <Card className="p-4">
            <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-muted p-1">
              {([["in", "+ আয়"], ["out", "− খরচ"], ["work", "+ নতুন কাজ"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setMode(k)} className={`rounded-lg py-2 text-sm font-semibold transition ${mode === k ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{l}</button>
              ))}
            </div>
            {mode === "in" && <IncomeForm day={day} onDone={load} />}
            {mode === "out" && <ExpenseForm day={day} onDone={load} />}
            {mode === "work" && <WorkForm onDone={load} />}
          </Card>

          {/* Day entries */}
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">দিনের লেনদেন</h2>
              <span className="text-xs text-muted-foreground">{bn(dayEntries.length)}টি</span>
            </div>
            {loading ? <p className="py-6 text-center text-sm text-muted-foreground">লোড হচ্ছে…</p> :
              dayEntries.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">এই দিনে কোনো লেনদেন নেই। উপরে থেকে যোগ করুন।</p> : (
              <ul className="divide-y">
                {dayEntries.map((e) => {
                  const isExp = e.kind === "expense";
                  return (
                    <li key={e.id} className="flex items-center gap-3 py-2.5">
                      <div className={`grid size-9 shrink-0 place-items-center rounded-full ${isExp ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
                        {isExp ? <ArrowUpCircle className="size-4" /> : <ArrowDownCircle className="size-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.label}{e.customer_name ? ` · ${e.customer_name}` : ""}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {e.notes || (isExp ? "খরচ" : "আয়")}
                          {Number(e.due_amount) > 0 && <span className="ml-2 text-destructive">বাকি {bnTk(Number(e.due_amount))}</span>}
                        </p>
                      </div>
                      <span className={`font-semibold tabular-nums ${isExp ? "text-destructive" : "text-primary"}`}>
                        {isExp ? "−" : "+"}{bnTk(isExp ? cost(e) : income(e))}
                      </span>
                      <Button size="icon" variant="ghost" onClick={() => del(e.id)}><Trash2 className="size-4 text-muted-foreground" /></Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {/* Work progress */}
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold"><ClipboardCheck className="size-4" /> কাজের অগ্রগতি</h2>
              <Link to="/applications" className="text-xs text-primary">সব দেখুন</Link>
            </div>
            <div className="mb-4 grid grid-cols-3 gap-2 text-center">
              <Mini n={newToday} l="নতুন" />
              <Mini n={pending.length} l="চলমান" />
              <Mini n={doneToday} l="সম্পন্ন" />
            </div>
            {pending.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">কোনো কাজ বাকি নেই 🎉</p> : (
              <ul className="max-h-[420px] space-y-2 overflow-y-auto">
                {pending.slice(0, 30).map((a) => {
                  const late = a.expected_date && a.expected_date < today;
                  return (
                    <li key={a.id} className={`rounded-xl border p-3 ${late ? "border-destructive/50 bg-destructive/5" : ""}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{a.applicant_name}</p>
                          <p className="text-xs text-muted-foreground">{a.custom_type || APP_TYPE_LABEL[a.app_type] || a.app_type}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px]">{STATUS_LABEL[a.status as AppStatus] ?? a.status}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        {late && <span className="flex items-center gap-1 text-[11px] text-destructive"><Clock className="size-3" /> দেরি</span>}
                        {a.applicant_phone && <a href={`tel:${a.applicant_phone}`} className="text-muted-foreground"><Phone className="size-3.5" /></a>}
                        <Button size="sm" variant="secondary" className="ml-auto h-7 gap-1 text-xs" onClick={() => advance(a)}>
                          <CheckCircle2 className="size-3.5" /> পরের ধাপ
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* 7 days */}
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">শেষ ৭ দিন</h2>
            <div className="flex h-36 items-end gap-2">
              {week.map((w) => (
                <button key={w.d} onClick={() => setDay(w.d)} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-28 w-full items-end justify-center gap-0.5">
                    <div className="w-1/2 rounded-t bg-primary" style={{ height: `${(w.inc / maxW) * 100}%` }} />
                    <div className="w-1/2 rounded-t bg-destructive/70" style={{ height: `${(w.exp / maxW) * 100}%` }} />
                  </div>
                  <span className={`text-[10px] ${w.d === day ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                    {new Date(w.d + "T00:00:00").toLocaleDateString("bn-BD", { weekday: "short" })}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" /> আয়</span>
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-destructive/70" /> খরচ</span>
              <span className="ml-auto">৭ দিনের লাভ {bnTk(week.reduce((s, w) => s + w.inc - w.exp, 0))}</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon: Icon, tone, sub, big }: { label: string; value: string; icon: typeof Wallet; tone: string; sub?: string; big?: boolean }) {
  return (
    <Card className={`p-4 ${big ? "border-primary/40 bg-primary/5" : ""}`}>
      <div className="flex items-center justify-between text-sm text-muted-foreground">{label}<Icon className={`size-4 ${tone}`} /></div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}
const Mini = ({ n, l }: { n: number; l: string }) => (
  <div className="rounded-xl bg-muted p-2"><p className="text-lg font-bold">{bn(n)}</p><p className="text-[11px] text-muted-foreground">{l}</p></div>
);

function Chips({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)} className={`rounded-full border px-3 py-1 text-xs ${value === c ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>{c}</button>
      ))}
    </div>
  );
}

function IncomeForm({ day, onDone }: { day: string; onDone: () => void }) {
  const { user } = useAuth();
  const [label, setLabel] = useState("");
  const [name, setName] = useState("");
  const [fee, setFee] = useState("");
  const [cost, setCost] = useState("");
  const [pay, setPay] = useState("নগদ");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const f = Number(fee);
    if (!user || !label.trim() || !(f > 0)) return toast.error("কাজের নাম ও টাকা দিন");
    setBusy(true);
    const d = pay === "বাকি" ? f : Math.min(Number(due) || 0, f);
    const { error } = await supabase.from("ledger_entries").insert({
      user_id: user.id, kind: "service", label: label.trim(), customer_name: name.trim() || null,
      customer_fee: f, govt_fee: Number(cost) || 0, due_amount: d, paid: d === 0, entry_date: day, notes: pay,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("আয় যোগ হয়েছে");
    setLabel(""); setName(""); setFee(""); setCost(""); setDue(""); onDone();
  };
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input placeholder="কী কাজ? (যেমন: NID কপি, ফটোকপি)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Input placeholder="গ্রাহকের নাম (ঐচ্ছিক)" value={name} onChange={(e) => setName(e.target.value)} />
        <Input type="number" inputMode="numeric" placeholder="গ্রাহক থেকে নেওয়া ৳" value={fee} onChange={(e) => setFee(e.target.value)} />
        <Input type="number" inputMode="numeric" placeholder="সরকারি ফি / খরচ ৳ (ঐচ্ছিক)" value={cost} onChange={(e) => setCost(e.target.value)} />
      </div>
      <Chips items={PAY} value={pay} onChange={setPay} />
      {pay !== "বাকি" && <Input type="number" inputMode="numeric" placeholder="আংশিক বাকি থাকলে ৳ (ঐচ্ছিক)" value={due} onChange={(e) => setDue(e.target.value)} />}
      <Button className="w-full" disabled={busy} onClick={save}><Plus className="size-4" /> আয় যোগ করুন</Button>
    </div>
  );
}

function ExpenseForm({ day, onDone }: { day: string; onDone: () => void }) {
  const { user } = useAuth();
  const [cat, setCat] = useState(EXPENSE_CATS[0]);
  const [amt, setAmt] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const a = Number(amt);
    if (!user || !(a > 0)) return toast.error("টাকার পরিমাণ দিন");
    setBusy(true);
    const { error } = await supabase.from("ledger_entries").insert({
      user_id: user.id, kind: "expense", label: cat, expense_amount: a, paid: true, entry_date: day, notes: note.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("খরচ যোগ হয়েছে");
    setAmt(""); setNote(""); onDone();
  };
  return (
    <div className="space-y-3">
      <Chips items={EXPENSE_CATS} value={cat} onChange={setCat} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Input type="number" inputMode="numeric" placeholder="কত টাকা ৳" value={amt} onChange={(e) => setAmt(e.target.value)} />
        <Input placeholder="নোট (ঐচ্ছিক)" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Button variant="destructive" className="w-full" disabled={busy} onClick={save}><Plus className="size-4" /> খরচ যোগ করুন</Button>
    </div>
  );
}

function WorkForm({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState(APP_TYPES[0]?.value ?? "other");
  const [fee, setFee] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!user || !name.trim()) return toast.error("গ্রাহকের নাম দিন");
    setBusy(true);
    const { error } = await supabase.from("applications").insert({
      user_id: user.id, applicant_name: name.trim(), applicant_phone: phone.trim() || null,
      app_type: type, customer_fee: Number(fee) || 0, expected_date: date || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("নতুন কাজ যোগ হয়েছে");
    setName(""); setPhone(""); setFee(""); setDate(""); onDone();
  };
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input placeholder="গ্রাহকের নাম" value={name} onChange={(e) => setName(e.target.value)} />
        <Input placeholder="মোবাইল (ঐচ্ছিক)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
          {APP_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <Input type="number" inputMode="numeric" placeholder="ফি ৳ (ঐচ্ছিক)" value={fee} onChange={(e) => setFee(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">ডেলিভারির তারিখ
        <Input type="date" className="w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <Button className="w-full" disabled={busy} onClick={save}><Plus className="size-4" /> কাজ যোগ করুন</Button>
    </div>
  );
}
