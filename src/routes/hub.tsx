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
  ChevronLeft, ChevronRight, ArrowDownCircle, ArrowUpCircle, Wallet, AlertCircle,
  Trash2, CheckCircle2, ClipboardList, CalendarDays, Plus, Minus,
} from "lucide-react";
import { bn, bnTk, APP_TYPE_LABEL, STATUS_LABEL, type Application, type LedgerEntry, type AppStatus } from "@/lib/applications";

export const Route = createFileRoute("/hub")({
  validateSearch: (s: Record<string, unknown>) => ({ tab: typeof s.tab === "string" ? s.tab : undefined }),
  head: () => ({
    meta: [
      { title: "দৈনিক খাতা — আজকের আয়, খরচ ও কাজের হিসাব" },
      { name: "description", content: "প্রতিদিনের আয়, খরচ, বকেয়া আর গ্রাহকের কাজের অগ্রগতি এক পাতায়।" },
      { property: "og:title", content: "দৈনিক খাতা — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "দিনের আয়-ব্যয় ও কাজের হিসাব সহজে রাখুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <AccountGuard allow="udyokta"><DailyKhata /></AccountGuard>,
});

const INCOME_CATS = ["অনলাইন সেবা", "ফটোকপি/প্রিন্ট", "ছবি তোলা", "কম্পোজ", "মোবাইল রিচার্জ", "অন্যান্য আয়"];
const EXPENSE_CATS = ["দোকান ভাড়া", "বিদ্যুৎ", "কাগজ-কালি", "ইন্টারনেট", "বেতন", "সরকারি ফি", "অন্যান্য খরচ"];
const METHODS = ["নগদ", "বিকাশ", "নগদ অ্যাপ", "রকেট"];
const FLOW: AppStatus[] = ["new", "docs_collected", "submitted_online", "verifying", "approved", "delivered"];

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const income = (e: LedgerEntry) => e.kind === "service" ? Number(e.customer_fee) * (Number(e.quantity) || 1) - Number(e.due_amount || 0) : 0;
const expense = (e: LedgerEntry) => e.kind === "expense" ? Number(e.expense_amount) : 0;

function DailyKhata() {
  const { user } = useAuth();
  const today = iso(new Date());
  const [date, setDate] = useState(today);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [week, setWeek] = useState<LedgerEntry[]>([]);
  const [dues, setDues] = useState<LedgerEntry[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [mode, setMode] = useState<"in" | "out">("in");
  const [cat, setCat] = useState(INCOME_CATS[0]);
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const [method, setMethod] = useState(METHODS[0]);
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState(false);
  const [cash, setCash] = useState("");

  const load = async () => {
    if (!user) return;
    const from = addDays(date, -6);
    const [w, d, a] = await Promise.all([
      supabase.from("ledger_entries").select("*").eq("user_id", user.id).gte("entry_date", from).lte("entry_date", date).order("created_at", { ascending: false }),
      supabase.from("ledger_entries").select("*").eq("user_id", user.id).gt("due_amount", 0).order("entry_date", { ascending: false }).limit(50),
      supabase.from("applications").select("*").eq("user_id", user.id).neq("status", "delivered").order("created_at", { ascending: false }).limit(50),
    ]);
    const all = (w.data ?? []) as LedgerEntry[];
    setWeek(all);
    setEntries(all.filter((e) => e.entry_date === date));
    setDues((d.data ?? []) as LedgerEntry[]);
    setApps((a.data ?? []) as Application[]);
  };
  useEffect(() => { load(); }, [user, date]);

  const totals = useMemo(() => {
    const inc = entries.reduce((s, e) => s + income(e), 0);
    const exp = entries.reduce((s, e) => s + expense(e), 0);
    const byMethod: Record<string, number> = {};
    entries.forEach((e) => { if (e.kind === "service") { const m = e.notes || "নগদ"; byMethod[m] = (byMethod[m] || 0) + income(e); } });
    return { inc, exp, net: inc - exp, due: dues.reduce((s, e) => s + Number(e.due_amount), 0), byMethod };
  }, [entries, dues]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = addDays(date, i - 6);
    const es = week.filter((e) => e.entry_date === d);
    return { d, inc: es.reduce((s, e) => s + income(e), 0), exp: es.reduce((s, e) => s + expense(e), 0) };
  }), [week, date]);
  const maxBar = Math.max(1, ...days.map((x) => Math.max(x.inc, x.exp)));

  const switchMode = (m: "in" | "out") => { setMode(m); setCat(m === "in" ? INCOME_CATS[0] : EXPENSE_CATS[0]); };

  const save = async () => {
    const amt = Number(amount);
    if (!user || !amt || amt <= 0) return toast.error("টাকার পরিমাণ লিখুন");
    setBusy(true);
    const dueAmt = mode === "in" ? Math.min(Number(due) || 0, amt) : 0;
    const { error } = await supabase.from("ledger_entries").insert({
      user_id: user.id, entry_date: date, kind: mode === "in" ? "service" : "expense", label: cat, quantity: 1,
      customer_fee: mode === "in" ? amt : 0, expense_amount: mode === "out" ? amt : 0,
      customer_name: who || null, notes: mode === "in" ? method : null, paid: dueAmt === 0, due_amount: dueAmt,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(mode === "in" ? "আয় যোগ হয়েছে" : "খরচ যোগ হয়েছে");
    setAmount(""); setDue(""); setWho(""); load();
  };

  const remove = async (id: string) => {
    if (!confirm("এই হিসাবটি মুছবেন?")) return;
    await supabase.from("ledger_entries").delete().eq("id", id); load();
  };
  const collect = async (e: LedgerEntry) => {
    await supabase.from("ledger_entries").update({ paid: true, due_amount: 0 }).eq("id", e.id);
    toast.success(`${bnTk(Number(e.due_amount))} আদায় হয়েছে`); load();
  };
  const advance = async (a: Application) => {
    const next = FLOW[Math.min(FLOW.indexOf(a.status) + 1, FLOW.length - 1)];
    await supabase.from("applications").update({ status: next }).eq("id", a.id);
    toast.success(`${a.applicant_name}: ${STATUS_LABEL[next]}`); load();
  };

  const counted = Number(cash) || 0;
  const cashExpected = (totals.byMethod["নগদ"] || 0) - totals.exp;
  const dateLabel = new Date(date + "T00:00:00").toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">দৈনিক খাতা</h1>
          <p className="text-sm text-muted-foreground">{dateLabel}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></Button>
          <Input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-40" />
          <Button size="icon" variant="outline" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight className="h-4 w-4" /></Button>
          {date !== today && <Button variant="ghost" onClick={() => setDate(today)}>আজ</Button>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={ArrowDownCircle} label="আয়" value={bnTk(totals.inc)} tone="text-primary" />
        <Stat icon={ArrowUpCircle} label="খরচ" value={bnTk(totals.exp)} tone="text-destructive" />
        <Stat icon={Wallet} label="নিট লাভ" value={bnTk(totals.net)} tone={totals.net >= 0 ? "text-primary" : "text-destructive"} />
        <Stat icon={AlertCircle} label="মোট বকেয়া" value={bnTk(totals.due)} tone="text-muted-foreground" />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="space-y-3 p-4 lg:col-span-2">
          <div className="grid grid-cols-2 gap-2">
            <Button variant={mode === "in" ? "default" : "outline"} onClick={() => switchMode("in")}><Plus className="mr-1 h-4 w-4" />আয়</Button>
            <Button variant={mode === "out" ? "destructive" : "outline"} onClick={() => switchMode("out")}><Minus className="mr-1 h-4 w-4" />খরচ</Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(mode === "in" ? INCOME_CATS : EXPENSE_CATS).map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-xs ${cat === c ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>{c}</button>
            ))}
          </div>
          <Input inputMode="numeric" placeholder="টাকার পরিমাণ" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className="h-12 text-lg" />
          {mode === "in" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {METHODS.map((m) => (
                  <button key={m} onClick={() => setMethod(m)} className={`rounded-md border px-3 py-1 text-xs ${method === m ? "border-primary bg-primary/10 font-semibold" : ""}`}>{m}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="গ্রাহকের নাম (ঐচ্ছিক)" value={who} onChange={(e) => setWho(e.target.value)} />
                <Input inputMode="numeric" placeholder="বকেয়া থাকলে" value={due} onChange={(e) => setDue(e.target.value.replace(/[^\d.]/g, ""))} />
              </div>
            </>
          )}
          <Button className="w-full" size="lg" disabled={busy} onClick={save}>সংরক্ষণ করুন</Button>
        </Card>

        <Card className="p-4 lg:col-span-3">
          <h2 className="mb-2 font-semibold">এই দিনের হিসাব ({bn(entries.length)})</h2>
          {entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">কোনো হিসাব নেই — বাম পাশ থেকে আয় বা খরচ যোগ করুন।</p>
          ) : (
            <ul className="max-h-80 divide-y overflow-auto">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${e.kind === "service" ? "bg-primary" : "bg-destructive"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.label}{e.customer_name ? ` · ${e.customer_name}` : ""}</p>
                    <p className="text-xs text-muted-foreground">{e.kind === "service" ? e.notes || "নগদ" : "খরচ"}{Number(e.due_amount) > 0 ? ` · বকেয়া ${bnTk(Number(e.due_amount))}` : ""}</p>
                  </div>
                  <span className={`font-semibold ${e.kind === "service" ? "text-primary" : "text-destructive"}`}>
                    {e.kind === "service" ? "+" : "−"}{bnTk(e.kind === "service" ? Number(e.customer_fee) * (Number(e.quantity) || 1) : Number(e.expense_amount))}
                  </span>
                  <Button size="icon" variant="ghost" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4" />গত ৭ দিন</h2>
          <div className="flex h-36 items-end gap-2">
            {days.map((x) => (
              <div key={x.d} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-28 w-full items-end justify-center gap-0.5">
                  <div className="w-1/2 rounded-t bg-primary" style={{ height: `${(x.inc / maxBar) * 100}%` }} title={bnTk(x.inc)} />
                  <div className="w-1/2 rounded-t bg-destructive/70" style={{ height: `${(x.exp / maxBar) * 100}%` }} title={bnTk(x.exp)} />
                </div>
                <span className={`text-[10px] ${x.d === date ? "font-bold" : "text-muted-foreground"}`}>{new Date(x.d + "T00:00:00").toLocaleDateString("bn-BD", { weekday: "short" })}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">সপ্তাহে আয় {bnTk(days.reduce((s, x) => s + x.inc, 0))} · খরচ {bnTk(days.reduce((s, x) => s + x.exp, 0))}</p>
        </Card>

        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">দিন শেষে ক্যাশ মেলানো</h2>
          <p className="text-sm text-muted-foreground">হিসাব অনুযায়ী বাক্সে থাকার কথা (নগদ আয় − খরচ): <b className="text-foreground">{bnTk(cashExpected)}</b></p>
          <div className="flex flex-wrap gap-2 text-xs">
            {Object.entries(totals.byMethod).map(([m, v]) => <span key={m} className="rounded bg-muted px-2 py-1">{m}: {bnTk(v)}</span>)}
          </div>
          <Input inputMode="numeric" placeholder="বাক্সে আসলে কত টাকা আছে?" value={cash} onChange={(e) => setCash(e.target.value.replace(/[^\d.]/g, ""))} />
          {cash && (
            <p className={`text-sm font-semibold ${counted - cashExpected === 0 ? "text-primary" : "text-destructive"}`}>
              {counted - cashExpected === 0 ? "✓ হিসাব মিলে গেছে" : counted > cashExpected ? `বেশি আছে ${bnTk(counted - cashExpected)}` : `কম আছে ${bnTk(cashExpected - counted)}`}
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold"><ClipboardList className="h-4 w-4" />চলমান কাজ ({bn(apps.length)})</h2>
            <Link to="/applications" className="text-xs text-primary">নতুন কাজ →</Link>
          </div>
          {apps.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">কোনো চলমান কাজ নেই</p> : (
            <ul className="max-h-72 divide-y overflow-auto">
              {apps.map((a) => {
                const late = a.expected_date && a.expected_date < today;
                return (
                  <li key={a.id} className="flex items-center gap-2 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{a.applicant_name}</p>
                      <p className={`text-xs ${late ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
                        {APP_TYPE_LABEL[a.app_type] ?? a.custom_type ?? a.app_type} · {STATUS_LABEL[a.status]}{late ? " · সময় পেরিয়ে গেছে" : ""}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => advance(a)}>পরের ধাপ</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-2 font-semibold">বকেয়া আদায় ({bn(dues.length)})</h2>
          {dues.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">কোনো বকেয়া নেই 🎉</p> : (
            <ul className="max-h-72 divide-y overflow-auto">
              {dues.map((e) => (
                <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.customer_name || "নামহীন গ্রাহক"} · {e.label}</p>
                    <p className="text-xs text-muted-foreground">{new Date(e.entry_date + "T00:00:00").toLocaleDateString("bn-BD")}</p>
                  </div>
                  <span className="font-semibold text-destructive">{bnTk(Number(e.due_amount))}</span>
                  <Button size="sm" variant="outline" onClick={() => collect(e)}><CheckCircle2 className="mr-1 h-4 w-4" />আদায়</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Wallet; label: string; value: string; tone: string }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-4 w-4" />{label}</div>
      <p className={`mt-1 text-xl font-bold ${tone}`}>{value}</p>
    </Card>
  );
}
