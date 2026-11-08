import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountGuard } from "@/components/AccountGuard";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  BarChart3, ClipboardList, UserSquare2, Wallet, LayoutDashboard, Search,
  Phone, User, ChevronRight, TrendingUp, Receipt, AlertCircle, Users, Plus,
} from "lucide-react";
import { bn, bnTk, APP_TYPE_LABEL, STATUS_LABEL, STATUS_TONE, type Application, type LedgerEntry } from "@/lib/applications";
import { formatBnDate } from "@/lib/utils";
import { toast } from "sonner";
import { AppsPage } from "@/routes/applications";
import { LedgerPage } from "@/routes/ledger";
import { ReportsPage } from "@/routes/reports";
import { CustomersPage } from "@/routes/customers";
import { TodayKhata } from "@/components/hub/TodayKhata";
import { NotebookPen } from "lucide-react";

type HubTab = "today" | "overview" | "customers" | "applications" | "ledger" | "reports";

type CustomerRow = {
  id: string; user_id: string; name: string; phone: string | null;
  nid: string | null; birth_reg?: string | null; area?: string | null;
  notes: string | null; active?: boolean; created_at: string;
};

export const Route = createFileRoute("/hub")({
  validateSearch: (s: Record<string, unknown>) => ({
    tab: (["today","overview","customers","applications","ledger","reports"].includes(s.tab as string) ? s.tab : "today") as HubTab,
    customer: typeof s.customer === "string" ? s.customer : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: "দৈনিক খাতা — আবেদন, আয়-ব্যয়, গ্রাহক ও রিপোর্ট" },
      { name: "description", content: "গ্রাহক CRM, আবেদন ট্র্যাকিং, দৈনিক হিসাব এবং আয়ের রিপোর্ট — সব এক জায়গায় সংযুক্ত।" },
      { property: "og:title", content: "দৈনিক খাতা — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "চারটি মডিউল একসাথে কানেক্টেড ভিউতে।" },
      { property: "og:url", content: "https://uddoktanetwork.com/hub" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/hub" }],
  }),
  component: () => <AccountGuard allow="udyokta"><HubPage /></AccountGuard>,
});

function HubPage() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(search.q ?? "");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [c, a, l] = await Promise.all([
      supabase.from("customers").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(2000),
      supabase.from("applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(2000),
      supabase.from("ledger_entries").select("*").eq("user_id", user.id).order("entry_date", { ascending: false }).limit(2000),
    ]);
    setCustomers((c.data ?? []) as CustomerRow[]);
    setApps((a.data ?? []) as Application[]);
    setLedger((l.data ?? []) as LedgerEntry[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const setTab = (tab: HubTab) => navigate({ to: "/hub", search: ((p: Record<string, unknown>) => ({ ...p, tab })) as never });
  const openCustomer = (id: string) => navigate({ to: "/hub", search: ((p: Record<string, unknown>) => ({ ...p, customer: id })) as never });
  const closeCustomer = () => navigate({ to: "/hub", search: ((p: Record<string, unknown>) => ({ ...p, customer: undefined })) as never });

  // Aggregate per customer
  const customerAgg = useMemo(() => {
    const map = new Map<string, { apps: Application[]; ledger: LedgerEntry[]; totalFee: number; totalDue: number; lastDate: string }>();
    for (const c of customers) map.set(c.id, { apps: [], ledger: [], totalFee: 0, totalDue: 0, lastDate: "" });
    for (const a of apps) {
      if (!a.customer_id) continue;
      const bucket = map.get(a.customer_id);
      if (!bucket) continue;
      bucket.apps.push(a);
      bucket.totalFee += Number(a.customer_fee || 0);
      if (!a.paid) bucket.totalDue += Number(a.customer_fee || 0);
      if (a.created_at > bucket.lastDate) bucket.lastDate = a.created_at;
    }
    for (const e of ledger) {
      if (!e.application_id) continue;
      const app = apps.find((x) => x.id === e.application_id);
      if (!app?.customer_id) continue;
      const bucket = map.get(app.customer_id);
      if (bucket) bucket.ledger.push(e);
    }
    return map;
  }, [customers, apps, ledger]);

  // Global search filter
  const q = query.trim().toLowerCase();
  const matchesQuery = (c: CustomerRow) => !q ||
    c.name.toLowerCase().includes(q) ||
    (c.phone ?? "").includes(q) ||
    (c.nid ?? "").includes(q);

  const filteredCustomers = customers.filter(matchesQuery);

  // KPI
  const today = new Date().toISOString().slice(0, 10);
  const todayLedger = ledger.filter((e) => e.entry_date === today);
  const todayIncome = todayLedger.filter((e) => e.kind === "service").reduce((s, e) => s + Number(e.customer_fee || 0) - Number(e.govt_fee || 0), 0);
  const totalDue = apps.filter((a) => !a.paid).reduce((s, a) => s + Number(a.customer_fee || 0), 0);
  const activeApps = apps.filter((a) => a.status !== "delivered").length;
  const activeCustomers = customers.filter((c) => c.active !== false).length;

  const selectedCustomer = search.customer ? customers.find((c) => c.id === search.customer) ?? null : null;

  return (
    <div className="space-y-4 pb-8">
      {/* Hero KPI */}
      <div className="hero-mesh relative rounded-3xl p-5 shadow-glow sm:p-7">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-foreground/15 text-primary-foreground backdrop-blur">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">দৈনিক খাতা</h1>
              <p className="text-xs opacity-90 sm:text-sm">আবেদন · আয়-ব্যয় · গ্রাহক · রিপোর্ট — প্রতিদিনের হিসাব এক জায়গায়</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <KpiTile icon={<TrendingUp className="h-4 w-4" />} label="আজকের আয়" value={bnTk(todayIncome)} />
            <KpiTile icon={<AlertCircle className="h-4 w-4" />} label="মোট বকেয়া" value={bnTk(totalDue)} />
            <KpiTile icon={<ClipboardList className="h-4 w-4" />} label="চলমান আবেদন" value={bn(activeApps)} />
            <KpiTile icon={<Users className="h-4 w-4" />} label="সক্রিয় গ্রাহক" value={bn(activeCustomers)} />
          </div>
        </div>
      </div>

      {/* Global search */}
      <Card className="p-2 flex items-center gap-2">
        <Search className="h-4 w-4 text-muted-foreground ml-2" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="গ্রাহকের নাম, মোবাইল বা NID খুঁজুন…"
          className="border-0 focus-visible:ring-0 shadow-none"
        />
      </Card>

      {/* Tabs */}
      <Tabs value={search.tab} onValueChange={(v) => setTab(v as HubTab)}>
        <TabsList className="grid w-full grid-cols-6 h-auto p-1">
          <TabTrig value="today" icon={<NotebookPen className="h-4 w-4" />} label="আজকের খাতা" />
          <TabTrig value="applications" icon={<ClipboardList className="h-4 w-4" />} label="আবেদন" />
          <TabTrig value="ledger" icon={<Wallet className="h-4 w-4" />} label="হিসাব" />
          <TabTrig value="overview" icon={<LayoutDashboard className="h-4 w-4" />} label="সারাংশ" />
          <TabTrig value="customers" icon={<UserSquare2 className="h-4 w-4" />} label="গ্রাহক" />
          <TabTrig value="reports" icon={<BarChart3 className="h-4 w-4" />} label="রিপোর্ট" />
        </TabsList>

        {loading ? (
          <p className="text-sm text-muted-foreground p-6 text-center">লোড হচ্ছে…</p>
        ) : (
          <>
            <TabsContent value="today" className="mt-4">
              <TodayKhata userId={user!.id} apps={apps} ledger={ledger} onChanged={load} onGoApps={() => setTab("applications")} />
            </TabsContent>
            <TabsContent value="overview" className="mt-4">
              <OverviewTab customers={customers} apps={apps} ledger={ledger} customerAgg={customerAgg} onOpenCustomer={openCustomer} />
            </TabsContent>
            <TabsContent value="customers" className="mt-4">
              <CustomersPage />
            </TabsContent>
            <TabsContent value="applications" className="mt-4">
              <AppsPage />
            </TabsContent>
            <TabsContent value="ledger" className="mt-4">
              <LedgerPage />
            </TabsContent>
            <TabsContent value="reports" className="mt-4">
              <ReportsPage />
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Customer Drawer */}
      <Sheet open={!!selectedCustomer} onOpenChange={(o) => !o && closeCustomer()}>
        <SheetContent className="w-full sm:max-w-[560px] overflow-y-auto">
          {selectedCustomer && (
            <CustomerDrawer
              customer={selectedCustomer}
              apps={customerAgg.get(selectedCustomer.id)?.apps ?? []}
              ledger={customerAgg.get(selectedCustomer.id)?.ledger ?? []}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function KpiTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-primary-foreground/15 backdrop-blur p-3">
      <div className="flex items-center gap-1.5 text-[11px] opacity-90 mb-1">{icon}{label}</div>
      <div className="text-lg font-bold sm:text-xl">{value}</div>
    </div>
  );
}

function TabTrig({ value, icon, label }: { value: string; icon: React.ReactNode; label: string }) {
  return (
    <TabsTrigger value={value} className="flex flex-col gap-0.5 py-2 px-1 text-[11px] sm:flex-row sm:text-sm sm:gap-2">
      {icon}<span>{label}</span>
    </TabsTrigger>
  );
}

// ---------- Overview Tab ----------
function OverviewTab({
  customers, apps, ledger, customerAgg, onOpenCustomer,
}: {
  customers: CustomerRow[]; apps: Application[]; ledger: LedgerEntry[];
  customerAgg: Map<string, { apps: Application[]; totalFee: number; totalDue: number; lastDate: string }>;
  onOpenCustomer: (id: string) => void;
}) {
  const topCustomers = [...customers]
    .map((c) => ({ c, agg: customerAgg.get(c.id) }))
    .filter((x) => x.agg && x.agg.apps.length > 0)
    .sort((a, b) => (b.agg!.totalFee) - (a.agg!.totalFee))
    .slice(0, 5);

  const recentApps = apps.slice(0, 5);
  const recentLedger = ledger.slice(0, 5);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">শীর্ষ গ্রাহক</h3>
          <Badge variant="secondary" className="text-[10px]">আয় অনুসারে</Badge>
        </div>
        {topCustomers.length === 0 ? (
          <p className="text-sm text-muted-foreground">এখনও কোনো ডেটা নেই</p>
        ) : (
          <div className="space-y-2">
            {topCustomers.map(({ c, agg }) => (
              <button key={c.id} onClick={() => onOpenCustomer(c.id)}
                className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors">
                <div className="h-9 w-9 rounded-full bg-primary/15 text-primary flex items-center justify-center font-semibold text-sm">
                  {c.name.slice(0, 1)}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <div className="font-medium text-sm truncate">{c.name}</div>
                  <div className="text-[11px] text-muted-foreground">{bn(agg!.apps.length)} আবেদন · {bnTk(agg!.totalFee)}</div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold mb-3">সাম্প্রতিক আবেদন</h3>
        {recentApps.length === 0 ? (
          <p className="text-sm text-muted-foreground">আবেদন নেই</p>
        ) : (
          <div className="space-y-2">
            {recentApps.map((a) => (
              <div key={a.id} className="p-2 rounded-lg border border-border">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm truncate">{a.applicant_name}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${STATUS_TONE[a.status]}`}>{STATUS_LABEL[a.status]}</span>
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {APP_TYPE_LABEL[a.app_type] ?? a.app_type} · {formatBnDate(a.created_at.slice(0, 10))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4 md:col-span-2">
        <h3 className="font-semibold mb-3">সাম্প্রতিক লেনদেন</h3>
        {recentLedger.length === 0 ? (
          <p className="text-sm text-muted-foreground">লেনদেন নেই</p>
        ) : (
          <div className="divide-y divide-border">
            {recentLedger.map((e) => (
              <div key={e.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{e.label}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatBnDate(e.entry_date)} · {e.kind === "service" ? "সেবা" : "খরচ"}
                    {e.customer_name && ` · ${e.customer_name}`}
                  </div>
                </div>
                <div className={`text-sm font-semibold ${e.kind === "service" ? "text-emerald-600" : "text-rose-600"}`}>
                  {e.kind === "service" ? "+" : "−"}{bnTk(e.kind === "service" ? e.customer_fee : e.expense_amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// ---------- Customers Tab ----------
function CustomersTab({
  customers, agg, onOpen, onRefresh,
}: {
  customers: CustomerRow[];
  agg: Map<string, { apps: Application[]; totalFee: number; totalDue: number; lastDate: string }>;
  onOpen: (id: string) => void;
  onRefresh: () => void;
}) {
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");

  const create = async () => {
    if (!user || !newName.trim()) return;
    const { error } = await supabase.from("customers").insert({
      user_id: user.id, name: newName.trim(), phone: newPhone.trim() || null,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("গ্রাহক যোগ হয়েছে");
    setNewName(""); setNewPhone(""); setAdding(false);
    onRefresh();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">মোট {bn(customers.length)} জন</p>
        <Button size="sm" onClick={() => setAdding((v) => !v)}>
          <Plus className="h-4 w-4 mr-1" /> নতুন গ্রাহক
        </Button>
      </div>
      {adding && (
        <Card className="p-3 space-y-2">
          <Input placeholder="নাম" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Input placeholder="মোবাইল (ঐচ্ছিক)" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" onClick={create}>সংরক্ষণ</Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>বাতিল</Button>
          </div>
        </Card>
      )}
      {customers.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">কোনো গ্রাহক নেই</Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {customers.map((c) => {
            const a = agg.get(c.id);
            const hasDue = (a?.totalDue ?? 0) > 0;
            return (
              <button key={c.id} onClick={() => onOpen(c.id)}
                className="card-premium text-left p-4 hover:border-primary/60 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="h-11 w-11 rounded-full bg-primary/15 text-primary flex items-center justify-center font-semibold">
                    {c.name.slice(0, 1)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold truncate">{c.name}</span>
                      {hasDue && <span className="h-2 w-2 rounded-full bg-amber-500" title="বকেয়া" />}
                    </div>
                    {c.phone && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                        <Phone className="h-3 w-3" />{c.phone}
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="secondary" className="text-[10px]">{bn(a?.apps.length ?? 0)} আবেদন</Badge>
                      {hasDue && <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">বকেয়া {bnTk(a!.totalDue)}</Badge>}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Applications Tab ----------
function ApplicationsTab({
  apps, customers, onOpenCustomer,
}: {
  apps: Application[]; customers: CustomerRow[]; onOpenCustomer: (id: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const filtered = statusFilter === "all" ? apps : apps.filter((a) => a.status === statusFilter);
  const customerName = (id: string | null) => id ? customers.find((c) => c.id === id)?.name : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <p className="text-sm text-muted-foreground flex-1">মোট {bn(filtered.length)} টি</p>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs border rounded-md px-2 py-1 bg-background">
          <option value="all">সব স্ট্যাটাস</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <Link to="/applications" className="text-xs text-primary hover:underline">পুরনো ইউআই</Link>
      </div>
      {filtered.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">আবেদন নেই</Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((a) => {
            const cname = customerName(a.customer_id ?? null);
            return (
              <Card key={a.id} className="p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{a.applicant_name}</div>
                    <div className="text-[11px] text-muted-foreground">{APP_TYPE_LABEL[a.app_type] ?? a.app_type}</div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded ${STATUS_TONE[a.status]}`}>{STATUS_LABEL[a.status]}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                  {a.applicant_phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{a.applicant_phone}</span>}
                  {a.expected_date && <span>ডেলিভারি: {formatBnDate(a.expected_date)}</span>}
                  <span>ফি: {bnTk(a.customer_fee)}</span>
                  {!a.paid && <span className="text-amber-600">বকেয়া</span>}
                </div>
                {a.customer_id && cname && (
                  <button onClick={() => onOpenCustomer(a.customer_id!)}
                    className="mt-2 text-xs text-primary hover:underline inline-flex items-center gap-1">
                    <User className="h-3 w-3" />{cname}-এর প্রোফাইল
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Ledger Tab ----------
function LedgerTab({
  entries, apps, onOpenCustomer,
}: {
  entries: LedgerEntry[]; apps: Application[]; onOpenCustomer: (id: string) => void;
}) {
  const [dateFilter, setDateFilter] = useState<string>("");
  const filtered = dateFilter ? entries.filter((e) => e.entry_date === dateFilter) : entries;
  const totalIn = filtered.filter((e) => e.kind === "service").reduce((s, e) => s + Number(e.customer_fee || 0), 0);
  const totalOut = filtered.filter((e) => e.kind === "expense").reduce((s, e) => s + Number(e.expense_amount || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="w-auto text-sm" />
        {dateFilter && <Button size="sm" variant="ghost" onClick={() => setDateFilter("")}>রিসেট</Button>}
        <Link to="/ledger" className="ml-auto text-xs text-primary hover:underline">পুরনো ইউআই</Link>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Card className="p-3 bg-emerald-500/5">
          <div className="text-[11px] text-muted-foreground">মোট আয়</div>
          <div className="text-lg font-bold text-emerald-600">{bnTk(totalIn)}</div>
        </Card>
        <Card className="p-3 bg-rose-500/5">
          <div className="text-[11px] text-muted-foreground">মোট খরচ</div>
          <div className="text-lg font-bold text-rose-600">{bnTk(totalOut)}</div>
        </Card>
      </div>
      {filtered.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">কোনো লেনদেন নেই</Card>
      ) : (
        <Card className="divide-y divide-border">
          {filtered.slice(0, 100).map((e) => {
            const app = e.application_id ? apps.find((a) => a.id === e.application_id) : null;
            return (
              <div key={e.id} className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{e.label}</div>
                  <div className="text-[11px] text-muted-foreground flex flex-wrap gap-2">
                    <span>{formatBnDate(e.entry_date)}</span>
                    {e.customer_name && <span>· {e.customer_name}</span>}
                    {!e.paid && e.kind === "service" && <span className="text-amber-600">· বকেয়া {bnTk(e.due_amount)}</span>}
                    {app?.customer_id && (
                      <button onClick={() => onOpenCustomer(app.customer_id!)} className="text-primary hover:underline">
                        · প্রোফাইল দেখুন
                      </button>
                    )}
                  </div>
                </div>
                <div className={`text-sm font-semibold whitespace-nowrap ${e.kind === "service" ? "text-emerald-600" : "text-rose-600"}`}>
                  {e.kind === "service" ? "+" : "−"}{bnTk(e.kind === "service" ? e.customer_fee : e.expense_amount)}
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

// ---------- Reports Tab ----------
function ReportsTab({ ledger, apps }: { ledger: LedgerEntry[]; apps: Application[] }) {
  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");
  const now = Date.now();
  const cutoff = range === "7d" ? now - 7 * 86400000 : range === "30d" ? now - 30 * 86400000 : 0;
  const filtered = ledger.filter((e) => new Date(e.entry_date).getTime() >= cutoff);
  const income = filtered.filter((e) => e.kind === "service").reduce((s, e) => s + Number(e.customer_fee || 0), 0);
  const gov = filtered.filter((e) => e.kind === "service").reduce((s, e) => s + Number(e.govt_fee || 0), 0);
  const expense = filtered.filter((e) => e.kind === "expense").reduce((s, e) => s + Number(e.expense_amount || 0), 0);
  const net = income - gov - expense;

  const byType: Record<string, { count: number; fee: number }> = {};
  const inRange = apps.filter((a) => new Date(a.created_at).getTime() >= cutoff);
  for (const a of inRange) {
    const k = APP_TYPE_LABEL[a.app_type] ?? a.app_type;
    byType[k] ??= { count: 0, fee: 0 };
    byType[k].count += 1;
    byType[k].fee += Number(a.customer_fee || 0);
  }
  const top = Object.entries(byType).sort((a, b) => b[1].fee - a[1].fee).slice(0, 8);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {(["7d","30d","all"] as const).map((r) => (
          <button key={r} onClick={() => setRange(r)}
            className={`text-xs px-3 py-1.5 rounded-md ${range === r ? "bg-primary text-primary-foreground" : "border"}`}>
            {r === "7d" ? "৭ দিন" : r === "30d" ? "৩০ দিন" : "সব"}
          </button>
        ))}
        <Link to="/reports" className="ml-auto text-xs text-primary hover:underline">বিস্তারিত রিপোর্ট</Link>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <StatCard label="মোট গ্রাহক ফি" value={bnTk(income)} tone="emerald" />
        <StatCard label="সরকারি ফি" value={bnTk(gov)} tone="slate" />
        <StatCard label="খরচ" value={bnTk(expense)} tone="rose" />
        <StatCard label="নেট লাভ" value={bnTk(net)} tone={net >= 0 ? "emerald" : "rose"} />
      </div>
      <Card className="p-4">
        <h3 className="font-semibold mb-3">সেবা অনুসারে আয়</h3>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">ডেটা নেই</p>
        ) : (
          <div className="space-y-2">
            {top.map(([name, v]) => {
              const max = top[0][1].fee || 1;
              const pct = (v.fee / max) * 100;
              return (
                <div key={name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="truncate">{name}</span>
                    <span className="text-muted-foreground">{bn(v.count)} টি · {bnTk(v.fee)}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: string; tone: "emerald" | "rose" | "slate" }) {
  const bgClass = tone === "emerald" ? "bg-emerald-500/5" : tone === "rose" ? "bg-rose-500/5" : "bg-muted";
  const textClass = tone === "emerald" ? "text-emerald-600" : tone === "rose" ? "text-rose-600" : "text-foreground";
  return (
    <Card className={`p-3 ${bgClass}`}>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={`text-lg font-bold ${textClass}`}>{value}</div>
    </Card>
  );
}

// ---------- Customer Drawer ----------
function CustomerDrawer({
  customer, apps, ledger,
}: {
  customer: CustomerRow; apps: Application[]; ledger: LedgerEntry[];
}) {
  const totalFee = apps.reduce((s, a) => s + Number(a.customer_fee || 0), 0);
  const totalDue = apps.filter((a) => !a.paid).reduce((s, a) => s + Number(a.customer_fee || 0), 0);
  const totalIn = ledger.filter((e) => e.kind === "service").reduce((s, e) => s + Number(e.customer_fee || 0), 0);

  return (
    <>
      <SheetHeader className="mb-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-full bg-primary/15 text-primary flex items-center justify-center font-bold text-lg">
            {customer.name.slice(0, 1)}
          </div>
          <div>
            <SheetTitle className="text-left">{customer.name}</SheetTitle>
            {customer.phone && (
              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <Phone className="h-3 w-3" />{customer.phone}
              </div>
            )}
          </div>
        </div>
      </SheetHeader>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <StatCard label="মোট আবেদন" value={bn(apps.length)} tone="slate" />
        <StatCard label="মোট আয়" value={bnTk(totalIn || totalFee)} tone="emerald" />
        <StatCard label="বকেয়া" value={bnTk(totalDue)} tone={totalDue > 0 ? "rose" : "slate"} />
      </div>

      <Tabs defaultValue="apps">
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="apps">আবেদন</TabsTrigger>
          <TabsTrigger value="ledger">লেনদেন</TabsTrigger>
          <TabsTrigger value="profile">প্রোফাইল</TabsTrigger>
        </TabsList>

        <TabsContent value="apps" className="mt-3 space-y-2">
          {apps.length === 0 ? <p className="text-sm text-muted-foreground text-center py-4">আবেদন নেই</p> : apps.map((a) => (
            <div key={a.id} className="p-3 rounded-lg border border-border">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-medium text-sm">{APP_TYPE_LABEL[a.app_type] ?? a.app_type}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${STATUS_TONE[a.status]}`}>{STATUS_LABEL[a.status]}</span>
              </div>
              <div className="text-[11px] text-muted-foreground flex flex-wrap gap-2">
                <span>{formatBnDate(a.created_at.slice(0, 10))}</span>
                <span>ফি {bnTk(a.customer_fee)}</span>
                {!a.paid && <span className="text-amber-600">বকেয়া</span>}
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="ledger" className="mt-3 space-y-2">
          {ledger.length === 0 ? <p className="text-sm text-muted-foreground text-center py-4">লেনদেন নেই</p> : ledger.map((e) => (
            <div key={e.id} className="p-3 rounded-lg border border-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{e.label}</div>
                <div className="text-[11px] text-muted-foreground">{formatBnDate(e.entry_date)}</div>
              </div>
              <div className={`text-sm font-semibold ${e.kind === "service" ? "text-emerald-600" : "text-rose-600"}`}>
                {e.kind === "service" ? "+" : "−"}{bnTk(e.kind === "service" ? e.customer_fee : e.expense_amount)}
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="profile" className="mt-3 space-y-2 text-sm">
          <Row label="নাম" value={customer.name} />
          <Row label="মোবাইল" value={customer.phone ?? "—"} />
          <Row label="NID" value={customer.nid ?? "—"} />
          {customer.area && <Row label="এলাকা" value={customer.area} />}
          <Row label="যোগ হয়েছে" value={formatBnDate(customer.created_at.slice(0, 10))} />
          <div className="pt-2">
            <Link to="/customer/$customerId" params={{ customerId: customer.id }}
              className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              পূর্ণ প্রোফাইল খুলুন <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-1.5 border-b border-border last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
