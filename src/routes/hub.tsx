import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, ClipboardList, Wallet, Users, BarChart3, LayoutDashboard, RefreshCw, TrendingUp, ArrowDownLeft, Receipt, Clock, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountGuard } from "@/components/AccountGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AppsPage } from "@/routes/applications";
import { LedgerPage } from "@/routes/ledger";
import { CustomersPage } from "@/routes/customers";
import { ReportsPage } from "@/routes/reports";
import { bn, bnTk, STATUS_FLOW, STATUS_LABEL, APP_TYPE_LABEL, type Application, type LedgerEntry } from "@/lib/applications";
import { khataDate, khataSummary } from "@/lib/daily-khata";
import { toast } from "sonner";

type HubTab = "applications" | "ledger" | "overview" | "customers" | "reports";
const sections = [
  { value: "applications", label: "আবেদন", icon: ClipboardList },
  { value: "ledger", label: "হিসাব", icon: Wallet },
  { value: "overview", label: "সারাংশ", icon: LayoutDashboard },
  { value: "customers", label: "গ্রাহক", icon: Users },
  { value: "reports", label: "রিপোর্ট", icon: BarChart3 },
] as const;
export const Route = createFileRoute("/hub")({
  validateSearch: (s: Record<string, unknown>) => ({
    tab: (sections.some((x) => x.value === s.tab) ? s.tab : "applications") as HubTab,
    customer: typeof s.customer === "string" ? s.customer : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => ({ meta: [
    { title: "দৈনিক খাতা — কাজ ও আয়-ব্যয় | উদ্যোক্তা নেটওয়ার্ক" },
    { name: "description", content: "প্রতিদিনের আবেদন, গ্রাহকের কাজ, আয়-ব্যয়, বকেয়া ও রিপোর্টের সংযুক্ত দৈনিক খাতা।" },
    { property: "og:title", content: "দৈনিক খাতা — উদ্যোক্তা নেটওয়ার্ক" },
    { property: "og:description", content: "প্রতিদিনের কাজের অগ্রগতি এবং আয়-ব্যয়ের সংযুক্ত হিসাব।" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ], links: [{ rel: "canonical", href: "https://uddoktanetwork.com/hub" }] }),
  component: () => <AccountGuard allow="udyokta"><HubPage /></AccountGuard>,
});

function HubPage() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [date, setDate] = useState(khataDate());
  const [apps, setApps] = useState<Application[]>([]);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [due, setDue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [work, daily, outstanding] = await Promise.all([
      supabase.from("applications").select("*").eq("user_id", user.id).neq("status", "delivered").order("expected_date", { ascending: true, nullsFirst: false }),
      supabase.from("ledger_entries").select("*").eq("user_id", user.id).eq("entry_date", date).order("created_at", { ascending: false }),
      supabase.from("ledger_entries").select("due_amount").eq("user_id", user.id).eq("kind", "service").eq("paid", false),
    ]);
    const error = work.error || daily.error || outstanding.error;
    if (error) toast.error("হিসাব লোড করা যায়নি। আবার চেষ্টা করুন।");
    else {
      setApps((work.data ?? []) as Application[]); setEntries((daily.data ?? []) as LedgerEntry[]);
      setDue((outstanding.data ?? []).reduce((s, e) => s + Number(e.due_amount), 0));
    }
    setLoading(false);
  }, [user, date]);
  useEffect(() => { void load(); }, [load]);
  const changed = useCallback(() => { void load(); setRevision((v) => v + 1); }, [load]);
  const setTab = (tab: HubTab) => navigate({ to: "/hub", search: { ...search, tab } });
  const summary = khataSummary(entries);
  const dueToday = apps.filter((a) => a.expected_date === date);
  const overdue = apps.filter((a) => a.expected_date && a.expected_date < khataDate());
  return <div className="daily-khata min-w-0 space-y-5 pb-8">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
      <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><BookOpen className="h-6 w-6" /></div><div><p className="text-xs text-muted-foreground">উদ্যোক্তা নেটওয়ার্ক</p><h1 className="text-2xl font-bold">দৈনিক খাতা</h1></div></div>
      <div className="flex items-center gap-2"><Input aria-label="হিসাবের তারিখ" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-40 bg-card" /><Button size="icon" variant="outline" aria-label="হালনাগাদ করুন" title="হালনাগাদ করুন" onClick={changed} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button></div>
    </header>
    <section aria-label="দৈনিক হিসাব" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[
        { label: "মোট আয়", value: summary.income, detail: `আদায় ${bnTk(summary.received)}`, icon: TrendingUp, tone: "text-success bg-success/10" },
        { label: "মোট ব্যয়", value: summary.govt + summary.expense, detail: `সরকারি ফি ${bnTk(summary.govt)}`, icon: ArrowDownLeft, tone: "text-destructive bg-destructive/10" },
        { label: "নিট লাভ", value: summary.net, detail: `${bn(summary.services)} টি সেবা`, icon: Wallet, tone: "text-primary bg-primary/10" },
        { label: "মোট বকেয়া", value: due, detail: `নির্বাচিত দিনে ${bnTk(summary.due)}`, icon: Receipt, tone: "text-warning-foreground bg-warning/15" },
      ].map((m) => <article key={m.label} className="rounded-lg border border-border bg-card p-4"><div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{m.label}</span><span className={`rounded-md p-1.5 ${m.tone}`}><m.icon className="h-4 w-4" /></span></div><div className="mt-2 break-words text-2xl font-bold tabular-nums">{loading ? "—" : bnTk(m.value)}</div><p className="mt-1 text-xs text-muted-foreground">{m.detail}</p></article>)}
    </section>
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-border py-3 text-xs"><span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-muted-foreground" />চলমান <b>{bn(apps.length)}</b></span><span>নির্বাচিত দিনে ডেলিভারি <b>{bn(dueToday.length)}</b></span><span className={overdue.length ? "text-destructive" : "text-muted-foreground"}>বিলম্বিত <b>{bn(overdue.length)}</b></span></div>
    <Tabs value={search.tab} onValueChange={(v) => setTab(v as HubTab)}>
      <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border bg-transparent p-0">
        {sections.map((s) => <TabsTrigger key={s.value} value={s.value} className="shrink-0 gap-2 rounded-none border-b-2 border-transparent px-3 py-3 shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"><s.icon className="h-4 w-4" />{s.label}</TabsTrigger>)}
      </TabsList>
      <TabsContent value="applications" className="mt-5"><AppsPage embedded onChanged={changed} /></TabsContent>
      <TabsContent value="ledger" className="mt-5"><LedgerPage embedded selectedDate={date} onDateChange={setDate} onChanged={changed} /></TabsContent>
      <TabsContent value="customers" className="mt-5"><CustomersPage key={revision} embedded /></TabsContent>
      <TabsContent value="reports" className="mt-5"><ReportsPage key={revision} embedded onChanged={changed} /></TabsContent>
      <TabsContent value="overview" className="mt-5 space-y-6">
        <section><h2 className="mb-3 text-base font-semibold">কাজের অগ্রগতি</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{STATUS_FLOW.filter((s) => s !== "delivered").map((s) => <div key={s} className="flex items-center justify-between border-b border-border py-3"><span className="text-sm text-muted-foreground">{STATUS_LABEL[s]}</span><b>{bn(apps.filter((a) => a.status === s).length)}</b></div>)}</div></section>
        <section><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">আসন্ন ডেলিভারি</h2><Button size="sm" variant="ghost" onClick={() => setTab("applications")}>সব কাজ<ChevronRight className="h-4 w-4" /></Button></div>{apps.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">চলমান কাজ নেই</p> : <div className="divide-y divide-border">{apps.slice(0, 8).map((a) => <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-medium">{a.applicant_name}</p><p className="text-xs text-muted-foreground">{a.custom_type || APP_TYPE_LABEL[a.app_type]} · {STATUS_LABEL[a.status]}</p></div><span className="text-xs">{a.expected_date || "তারিখ নেই"}</span></div>)}</div>}</section>
        <section><h2 className="mb-3 font-semibold">দিনের লেনদেন</h2>{entries.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">এই দিনে লেনদেন নেই</p> : entries.map((e) => <div key={e.id} className="flex items-center justify-between gap-3 border-b border-border py-3 text-sm"><span>{e.label}<span className="ml-2 text-xs text-muted-foreground">{e.customer_name}</span></span><b className={e.kind === "service" ? "text-success" : "text-destructive"}>{e.kind === "service" ? "+" : "−"}{bnTk(e.kind === "service" ? Number(e.customer_fee) * e.quantity : Number(e.expense_amount))}</b></div>)}</section>
      </TabsContent>
    </Tabs>
  </div>;
}
