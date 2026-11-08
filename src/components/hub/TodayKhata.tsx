import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid } from "recharts";
import {
  ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Wallet, ClipboardCheck,
  Plus, Minus, Trash2, AlertTriangle, Scale, CalendarDays,
} from "lucide-react";
import { bn, bnTk, APP_TYPE_LABEL, STATUS_LABEL, STATUS_TONE, type Application, type LedgerEntry } from "@/lib/applications";
import { toast } from "sonner";

const INCOME_CATS = ["সেবা ফি", "প্রিন্ট/ফটোকপি", "কম্পোজ", "ছবি প্রিন্ট", "বিকাশ/নগদ কমিশন", "অন্যান্য আয়"];
const EXPENSE_CATS = ["দোকান ভাড়া", "বিদ্যুৎ বিল", "কাগজ-কালি", "ইন্টারনেট", "কর্মচারী বেতন", "নাস্তা/যাতায়াত", "অন্যান্য খরচ"];
const METHODS = ["নগদ টাকা", "বিকাশ", "নগদ", "রকেট", "ব্যাংক"];

const ymd = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const income = (e: LedgerEntry) => (e.kind === "service" ? Number(e.customer_fee || 0) - Number(e.govt_fee || 0) : 0);
const expense = (e: LedgerEntry) => (e.kind === "expense" ? Number((e as any).expense_amount || 0) : 0);
const methodOf = (e: LedgerEntry) => {
  const m = /\[(.+?)\]/.exec((e as any).notes ?? "");
  return m?.[1] ?? "নগদ টাকা";
};

export function TodayKhata({
  userId, apps, ledger, onChanged, onGoApps,
}: {
  userId: string; apps: Application[]; ledger: LedgerEntry[];
  onChanged: () => void; onGoApps: () => void;
}) {
  const [day, setDay] = useState(() => ymd(new Date()));
  const [dlg, setDlg] = useState<null | "service" | "expense">(null);
  const [cashInHand, setCashInHand] = useState("");

  const shift = (n: number) => { const d = new Date(day); d.setDate(d.getDate() + n); setDay(ymd(d)); };
  const isToday = day === ymd(new Date());

  const dayEntries = useMemo(() => ledger.filter((e) => e.entry_date === day), [ledger, day]);
  const prevDay = useMemo(() => { const d = new Date(day); d.setDate(d.getDate() - 1); return ymd(d); }, [day]);
  const prevEntries = ledger.filter((e) => e.entry_date === prevDay);

  const inc = dayEntries.reduce((s, e) => s + income(e), 0);
  const exp = dayEntries.reduce((s, e) => s + expense(e), 0);
  const net = inc - exp;
  const prevNet = prevEntries.reduce((s, e) => s + income(e) - expense(e), 0);

  const dayApps = apps.filter((a) => a.created_at.slice(0, 10) === day);
  const doneApps = dayApps.filter((a) => a.status === "delivered" || a.status === "approved").length;
  const stale = apps.filter((a) => a.status !== "delivered" && (Date.now() - new Date(a.created_at).getTime()) > 3 * 86400000);

  const statusCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const a of apps) if (a.status !== "delivered") m[a.status] = (m[a.status] ?? 0) + 1;
    return m;
  }, [apps]);

  const week = useMemo(() => {
    const out: { d: string; আয়: number; খরচ: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(day); d.setDate(d.getDate() - i); const k = ymd(d);
      const es = ledger.filter((e) => e.entry_date === k);
      out.push({ d: d.toLocaleDateString("bn-BD", { weekday: "short" }), আয়: es.reduce((s, e) => s + income(e), 0), খরচ: es.reduce((s, e) => s + expense(e), 0) });
    }
    return out;
  }, [ledger, day]);
  const weekNet = week.reduce((s, w) => s + w.আয় - w.খরচ, 0);

  const cashExpected = dayEntries.filter((e) => methodOf(e) === "নগদ টাকা").reduce((s, e) => s + income(e) - expense(e), 0);
  const cashDiff = cashInHand === "" ? null : Number(cashInHand) - cashExpected;

  const byMethod = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of dayEntries) if (e.kind === "service") m[methodOf(e)] = (m[methodOf(e)] ?? 0) + income(e);
    return Object.entries(m);
  }, [dayEntries]);

  const remove = async (id: string) => {
    if (!confirm("এই এন্ট্রি মুছবেন?")) return;
    const { error } = await supabase.from("ledger_entries").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); onChanged();
  };

  const dateLabel = new Date(day).toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-4">
      {/* Date + quick actions */}
      <Card className="p-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => shift(-1)} aria-label="আগের দিন"><ChevronLeft className="h-4 w-4" /></Button>
          <div className="flex items-center gap-2 px-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            <div>
              <div className="text-sm font-semibold">{isToday ? "আজ" : dateLabel}</div>
              {isToday && <div className="text-[11px] text-muted-foreground">{dateLabel}</div>}
            </div>
          </div>
          <Button size="icon" variant="ghost" onClick={() => shift(1)} disabled={isToday} aria-label="পরের দিন"><ChevronRight className="h-4 w-4" /></Button>
          <Input type="date" value={day} max={ymd(new Date())} onChange={(e) => e.target.value && setDay(e.target.value)} className="h-8 w-[140px]" />
        </div>
        <div className="ml-auto flex gap-2">
          <Button onClick={() => setDlg("service")} className="gap-1"><Plus className="h-4 w-4" />আয় লিখুন</Button>
          <Button onClick={() => setDlg("expense")} variant="outline" className="gap-1 border-destructive/40 text-destructive hover:bg-destructive/10"><Minus className="h-4 w-4" />খরচ লিখুন</Button>
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<TrendingUp className="h-4 w-4" />} label="আয়" value={bnTk(inc)} tone="text-primary" />
        <Kpi icon={<TrendingDown className="h-4 w-4" />} label="খরচ" value={bnTk(exp)} tone="text-destructive" />
        <Kpi icon={<Wallet className="h-4 w-4" />} label="নিট লাভ" value={bnTk(net)} tone={net >= 0 ? "text-primary" : "text-destructive"}
          sub={prevNet === net ? "আগের দিনের সমান" : `আগের দিনের চেয়ে ${bnTk(Math.abs(net - prevNet))} ${net > prevNet ? "বেশি ▲" : "কম ▼"}`} />
        <Kpi icon={<ClipboardCheck className="h-4 w-4" />} label="নতুন কাজ" value={`${bn(dayApps.length)}টি`} tone="text-foreground"
          sub={`${bn(doneApps)}টি সম্পন্ন · ${bn(dayApps.length - doneApps)}টি বাকি`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Entries */}
        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">দিনের লেনদেন</h3>
            <span className="text-xs text-muted-foreground">{bn(dayEntries.length)}টি এন্ট্রি</span>
          </div>
          {dayEntries.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              এই দিনে কোনো লেনদেন নেই। উপরের "আয় লিখুন" বা "খরচ লিখুন" চাপুন।
            </div>
          ) : (
            <ul className="divide-y">
              {dayEntries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2.5">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${e.kind === "service" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
                    {e.kind === "service" ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.label}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {methodOf(e)}{(e as any).customer_name ? ` · ${(e as any).customer_name}` : ""}
                    </div>
                  </div>
                  <div className={`text-sm font-semibold ${e.kind === "service" ? "text-primary" : "text-destructive"}`}>
                    {e.kind === "service" ? "+" : "−"}{bnTk(e.kind === "service" ? income(e) : expense(e))}
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => remove(e.id)} aria-label="মুছুন">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Cash check */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2"><Scale className="h-4 w-4 text-primary" /><h3 className="font-semibold">ক্যাশ মেলানো</h3></div>
          <div className="space-y-1.5 text-sm">
            {byMethod.length === 0 && <div className="text-xs text-muted-foreground">কোনো আয় নেই</div>}
            {byMethod.map(([m, v]) => (
              <div key={m} className="flex justify-between"><span className="text-muted-foreground">{m}</span><span className="font-medium">{bnTk(v)}</span></div>
            ))}
          </div>
          <div className="rounded-xl bg-muted/60 p-3 text-sm">
            <div className="flex justify-between"><span>বাক্সে থাকার কথা</span><b>{bnTk(cashExpected)}</b></div>
          </div>
          <Input type="number" inputMode="numeric" placeholder="বাক্সে আসলে কত টাকা আছে?" value={cashInHand} onChange={(e) => setCashInHand(e.target.value)} />
          {cashDiff !== null && (
            <div className={`rounded-xl p-2.5 text-center text-sm font-medium ${cashDiff === 0 ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
              {cashDiff === 0 ? "✓ হিসাব মিলে গেছে" : cashDiff > 0 ? `${bnTk(cashDiff)} বেশি আছে` : `${bnTk(-cashDiff)} কম আছে`}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Week chart */}
        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">গত ৭ দিন</h3>
            <span className="text-xs text-muted-foreground">নিট লাভ: <b className={weekNet >= 0 ? "text-primary" : "text-destructive"}>{bnTk(weekNet)}</b></span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="d" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="আয়" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="খরচ" fill="var(--destructive)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Work progress */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">চলমান কাজ</h3>
            <Button size="sm" variant="ghost" onClick={onGoApps}>সব দেখুন</Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(statusCounts).length === 0 && <span className="text-xs text-muted-foreground">কোনো চলমান কাজ নেই</span>}
            {Object.entries(statusCounts).map(([s, n]) => (
              <span key={s} className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_TONE[s as keyof typeof STATUS_TONE] ?? ""}`}>
                {STATUS_LABEL[s as keyof typeof STATUS_LABEL] ?? s}: {bn(n)}
              </span>
            ))}
          </div>
          {stale.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-destructive"><AlertTriangle className="h-3.5 w-3.5" />৩ দিনের বেশি পড়ে আছে ({bn(stale.length)})</div>
              <ul className="space-y-1.5">
                {stale.slice(0, 5).map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-lg border border-destructive/20 bg-destructive/5 px-2.5 py-1.5 text-xs">
                    <span className="truncate">{(a as any).customer_name || "গ্রাহক"} · {APP_TYPE_LABEL[(a as any).app_type] ?? "আবেদন"}</span>
                    <Badge variant="outline" className="text-[10px]">{STATUS_LABEL[a.status as keyof typeof STATUS_LABEL]}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <EntryDialog kind={dlg} day={day} userId={userId} onClose={() => setDlg(null)} onSaved={() => { setDlg(null); onChanged(); }} />
    </div>
  );
}

function Kpi({ icon, label, value, tone, sub }: { icon: React.ReactNode; label: string; value: string; tone: string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className={`mt-1 text-xl font-bold sm:text-2xl ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div>}
    </Card>
  );
}

function EntryDialog({ kind, day, userId, onClose, onSaved }: {
  kind: null | "service" | "expense"; day: string; userId: string; onClose: () => void; onSaved: () => void;
}) {
  const [cat, setCat] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState(METHODS[0]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const cats = kind === "expense" ? EXPENSE_CATS : INCOME_CATS;

  const reset = () => { setCat(""); setAmount(""); setMethod(METHODS[0]); setName(""); setNote(""); };

  const save = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error("টাকার পরিমাণ লিখুন");
    const label = cat || (kind === "expense" ? "খরচ" : "আয়");
    setSaving(true);
    const row: Record<string, unknown> = {
      user_id: userId, kind, label, entry_date: day, quantity: 1, paid: true,
      notes: `[${method}]${note ? " " + note : ""}`,
      customer_name: name || null,
      ...(kind === "expense" ? { expense_amount: amt, customer_fee: 0 } : { customer_fee: amt, govt_fee: 0 }),
    };
    const { error } = await supabase.from("ledger_entries").insert(row as never);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(kind === "expense" ? "খরচ যোগ হয়েছে" : "আয় যোগ হয়েছে");
    reset(); onSaved();
  };

  return (
    <Dialog open={!!kind} onOpenChange={(o) => { if (!o) { reset(); onClose(); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{kind === "expense" ? "খরচ লিখুন" : "আয় লিখুন"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Input autoFocus type="number" inputMode="numeric" placeholder="৳ টাকার পরিমাণ" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12 text-lg font-semibold" />
          <div>
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">ধরন</div>
            <div className="flex flex-wrap gap-1.5">
              {cats.map((c) => (
                <button key={c} type="button" onClick={() => setCat(c)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${cat === c ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{c}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">কীভাবে</div>
            <div className="flex flex-wrap gap-1.5">
              {METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${method === m ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{m}</button>
              ))}
            </div>
          </div>
          {kind === "service" && <Input placeholder="গ্রাহকের নাম (ঐচ্ছিক)" value={name} onChange={(e) => setName(e.target.value)} />}
          <Input placeholder="নোট (ঐচ্ছিক)" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button className="w-full" onClick={save} disabled={saving}>{saving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
