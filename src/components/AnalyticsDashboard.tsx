import { useEffect, useMemo, useState } from "react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
  AreaChart, Area,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { TrendingUp, Wallet, AlertCircle, Users, BabyIcon, Landmark, Settings2, FileText, ClipboardList, CheckCircle2, Clock } from "lucide-react";
import { DrilldownSheet, type DrillFilter } from "@/components/DrilldownSheet";
import { DashboardCustomize, useDashboardConfig, type WidgetId } from "@/components/DashboardCustomize";
import { STATUS_LABEL as APP_STATUS_LABEL, APP_TYPE_LABEL, type AppStatus } from "@/lib/applications";

type Stats = {
  birthCount: number;
  voterCount: number;
  taxCount: number;
  taxTotal: number;
  taxPaid: number;
  taxDue: number;
  voterByWard: { name: string; value: number }[];
  voterByGender: { name: string; value: number }[];
  birthByWard: { name: string; value: number }[];
  birthByGender: { name: string; value: number }[];
  recentLedger: { date: string; income: number; expense: number }[];
  ledgerTrend: { date: string; net: number }[];
  appsTotal: number;
  appsDelivered: number;
  appsPending: number;
  appsToday: number;
  appsByStatus: { name: string; value: number; key: AppStatus }[];
  appsByType: { name: string; value: number }[];
};

const EMPTY: Stats = {
  birthCount: 0, voterCount: 0, taxCount: 0,
  taxTotal: 0, taxPaid: 0, taxDue: 0,
  voterByWard: [], voterByGender: [], birthByWard: [], birthByGender: [],
  recentLedger: [], ledgerTrend: [],
  appsTotal: 0, appsDelivered: 0, appsPending: 0, appsToday: 0,
  appsByStatus: [], appsByType: [],
};

const PIE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--success))",
  "hsl(var(--warning, 38 92% 50%))",
  "hsl(var(--destructive))",
  "hsl(var(--accent))",
  "hsl(var(--muted-foreground))",
  "#a78bfa",
  "#22d3ee",
  "#f472b6",
  "#facc15",
];

const bn = (n: number) => Number(n || 0).toLocaleString("bn-BD");
const tk = (n: number) =>
  "৳ " + Math.round(Number(n || 0)).toLocaleString("bn-BD");

export function AnalyticsDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [drill, setDrill] = useState<{ filter: DrillFilter; title: string } | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const { config, save } = useDashboardConfig();

  const openDrill = (filter: DrillFilter, title: string) => setDrill({ filter, title });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const since14 = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
        const todayStr = new Date().toISOString().slice(0, 10);
        const [birth, voter, tax, ledger, apps] = await Promise.all([
          supabase.from("birth_records").select("ward,gender").limit(5000),
          supabase.from("voter_records").select("ward,gender").limit(10000),
          supabase.from("tax_records").select("total_tax,paid_amount,due_amount").limit(10000),
          supabase
            .from("ledger_entries")
            .select("entry_date,kind,customer_fee,govt_fee,quantity,expense_amount,paid")
            .gte("entry_date", since14)
            .order("entry_date", { ascending: true })
            .limit(2000),
          supabase
            .from("applications")
            .select("status,app_type,custom_type,created_at")
            .limit(5000),
        ]);
        if (cancelled) return;

        const birthRows = birth.data ?? [];
        const voterRows = voter.data ?? [];
        const taxRows = tax.data ?? [];
        const ledRows = ledger.data ?? [];
        const appRows = (apps.data ?? []) as any[];

        const wardCount = (rows: { ward: string | null }[]) => {
          const m = new Map<string, number>();
          for (const r of rows) {
            const w = (r.ward || "অজানা").toString().trim() || "অজানা";
            m.set(w, (m.get(w) || 0) + 1);
          }
          return [...m.entries()]
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 9);
        };

        const genderCount = (rows: { gender: string | null }[]) => {
          let m = 0, f = 0, o = 0;
          for (const r of rows) {
            const g = (r.gender || "").toLowerCase();
            if (g.startsWith("m") || g.includes("পুরুষ") || g.includes("ছেলে")) m++;
            else if (g.startsWith("f") || g.includes("মহিলা") || g.includes("নারী") || g.includes("মেয়ে")) f++;
            else o++;
          }
          const arr = [
            { name: "পুরুষ", value: m },
            { name: "মহিলা", value: f },
          ];
          if (o) arr.push({ name: "অন্যান্য", value: o });
          return arr.filter((x) => x.value > 0);
        };

        let taxTotal = 0, taxPaid = 0, taxDue = 0;
        for (const r of taxRows) {
          taxTotal += Number(r.total_tax || 0);
          taxPaid += Number(r.paid_amount || 0);
          taxDue += Number(r.due_amount || 0);
        }

        // Last 14 days ledger aggregation
        const dayMap = new Map<string, { income: number; expense: number }>();
        for (const r of ledRows) {
          const d = (r as any).entry_date as string;
          if (!d) continue;
          const cur = dayMap.get(d) || { income: 0, expense: 0 };
          if ((r as any).kind === "service") {
            const fee = Number((r as any).customer_fee || 0) - Number((r as any).govt_fee || 0);
            cur.income += fee * Number((r as any).quantity || 1);
          } else if ((r as any).kind === "expense") {
            cur.expense += Number((r as any).expense_amount || 0);
          }
          dayMap.set(d, cur);
        }
        const recentLedger = [...dayMap.entries()]
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([date, v]) => ({
            date: date.slice(5).replace(/-/g, "/"),
            income: Math.round(v.income),
            expense: Math.round(v.expense),
          }));
        const ledgerTrend = recentLedger.map((r) => ({ date: r.date, net: r.income - r.expense }));

        // Applications aggregation
        const statusMap = new Map<string, number>();
        const typeMap = new Map<string, number>();
        let appsDelivered = 0, appsPending = 0, appsToday = 0;
        for (const a of appRows) {
          const s = (a.status || "new") as AppStatus;
          statusMap.set(s, (statusMap.get(s) || 0) + 1);
          if (s === "delivered") appsDelivered++; else appsPending++;
          const tKey = a.app_type === "other" && a.custom_type ? a.custom_type : a.app_type;
          const tLabel = a.app_type === "other" && a.custom_type ? a.custom_type : (APP_TYPE_LABEL[a.app_type] || a.app_type);
          typeMap.set(tLabel, (typeMap.get(tLabel) || 0) + 1);
          if (typeof a.created_at === "string" && a.created_at.slice(0, 10) === todayStr) appsToday++;
          void tKey;
        }
        const appsByStatus = [...statusMap.entries()]
          .map(([key, value]) => ({ key: key as AppStatus, name: APP_STATUS_LABEL[key as AppStatus] || key, value }))
          .sort((a, b) => b.value - a.value);
        const appsByType = [...typeMap.entries()]
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 7);

        setStats({
          birthCount: birthRows.length,
          voterCount: voterRows.length,
          taxCount: taxRows.length,
          taxTotal,
          taxPaid,
          taxDue,
          voterByWard: wardCount(voterRows as any),
          voterByGender: genderCount(voterRows as any),
          birthByWard: wardCount(birthRows as any),
          birthByGender: genderCount(birthRows as any),
          recentLedger,
          ledgerTrend,
          appsTotal: appRows.length,
          appsDelivered,
          appsPending,
          appsToday,
          appsByStatus,
          appsByType,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const collectionRate = useMemo(() => {
    if (!stats.taxTotal) return 0;
    return Math.round((stats.taxPaid / stats.taxTotal) * 100);
  }, [stats]);

  if (!user) return null;

  const widgets: Record<WidgetId, { available: boolean; fullWidth?: boolean; node: React.ReactNode }> = {
    kpis: {
      available: true,
      fullWidth: true,
      node: (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="মোট ট্যাক্স" value={tk(stats.taxTotal)} icon={<Landmark className="h-5 w-5" />} hint={`${bn(stats.taxCount)} রেকর্ড`} tone="indigo"
            onClick={() => openDrill({ kind: "tax", status: "all" }, "সকল ট্যাক্স রেকর্ড")} />
          <Kpi label="আদায় হয়েছে" value={tk(stats.taxPaid)} icon={<Wallet className="h-5 w-5" />} hint={`${bn(collectionRate)}% সংগ্রহ`} tone="success"
            onClick={() => openDrill({ kind: "tax", status: "paid" }, "আদায়কৃত ট্যাক্স")} />
          <Kpi label="বকেয়া" value={tk(stats.taxDue)} icon={<AlertCircle className="h-5 w-5" />} tone="danger"
            onClick={() => openDrill({ kind: "tax", status: "due" }, "বকেয়া করদাতা")} />
          <Kpi label="মোট নথি" value={bn(stats.birthCount + stats.voterCount + stats.taxCount)} icon={<TrendingUp className="h-5 w-5" />} hint="জন্ম + ভোটার + ট্যাক্স" tone="violet"
            onClick={() => openDrill({ kind: "voter" }, "সকল ভোটার")} />
        </div>
      ),
    },
    progress: {
      available: stats.taxTotal > 0,
      fullWidth: true,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-emerald-500/10 via-card to-sky-500/10 border-emerald-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="relative mb-3 flex items-end justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">ট্যাক্স সংগ্রহ অগ্রগতি</div>
              <div className="mt-0.5 text-2xl font-bold bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent">{bn(collectionRate)}% সম্পন্ন</div>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              {tk(stats.taxPaid)} / {tk(stats.taxTotal)}
            </div>
          </div>
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-sky-500 to-violet-500 transition-all shadow-glow"
              style={{ width: `${Math.min(100, collectionRate)}%` }} />
          </div>
        </div>
      ),
    },
    taxPie: {
      available: stats.taxTotal > 0,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-emerald-500/10 via-card to-rose-500/10 border-emerald-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-rose-500/20 blur-3xl" />
          <h3 className="relative mb-2 text-sm font-bold bg-gradient-to-r from-emerald-600 to-rose-600 bg-clip-text text-transparent">ট্যাক্স বিন্যাস</h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[{ name: "আদায়", value: stats.taxPaid }, { name: "বকেয়া", value: stats.taxDue }]}
                  dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}
                  onClick={(d: any) =>
                    openDrill({ kind: "tax", status: d?.name === "বকেয়া" ? "due" : "paid" },
                      d?.name === "বকেয়া" ? "বকেয়া করদাতা" : "আদায়কৃত ট্যাক্স")}
                  style={{ cursor: "pointer" }}
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#f43f5e" />
                </Pie>
                <Tooltip formatter={(v: number) => tk(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    genderPie: {
      available: stats.voterByGender.length > 0,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-sky-500/10 via-card to-pink-500/10 border-sky-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-pink-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-sky-600 to-pink-600 bg-clip-text text-transparent">
            <Users className="h-4 w-4 text-sky-600" /> ভোটার লিঙ্গ অনুপাত
          </h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.voterByGender} dataKey="value" nameKey="name" outerRadius={80}
                  label={(e) => `${e.name}: ${bn(Number(e.value))}`}
                  onClick={(d: any) => {
                    const g = d?.name === "পুরুষ" ? "m" : d?.name === "মহিলা" ? "f" : "o";
                    openDrill({ kind: "voter", gender: g }, `${d?.name} ভোটার`);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  {stats.voterByGender.map((_, i) => (<Cell key={i} fill={["#0ea5e9", "#ec4899", "#a78bfa"][i % 3]} />))}
                </Pie>
                <Tooltip formatter={(v: number) => bn(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    voterByWard: {
      available: stats.voterByWard.length > 0,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-indigo-500/10 via-card to-violet-500/10 border-indigo-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-indigo-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
            <Users className="h-4 w-4 text-indigo-600" /> ওয়ার্ড অনুযায়ী ভোটার
          </h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.voterByWard}>
                <defs>
                  <linearGradient id="gradVoter" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="100%" stopColor="#a78bfa" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip formatter={(v: number) => bn(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Bar dataKey="value" fill="url(#gradVoter)" radius={[6, 6, 0, 0]} style={{ cursor: "pointer" }}
                  onClick={(d: any) => openDrill({ kind: "voter", ward: d?.name }, `ওয়ার্ড ${d?.name} — ভোটার`)} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    birthByWard: {
      available: stats.birthByWard.length > 0,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-amber-500/10 via-card to-orange-500/10 border-amber-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-orange-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent">
            <BabyIcon className="h-4 w-4 text-amber-600" /> ওয়ার্ড অনুযায়ী জন্ম নিবন্ধন
          </h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.birthByWard}>
                <defs>
                  <linearGradient id="gradBirth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#fb923c" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip formatter={(v: number) => bn(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Bar dataKey="value" fill="url(#gradBirth)" radius={[6, 6, 0, 0]} style={{ cursor: "pointer" }}
                  onClick={(d: any) => openDrill({ kind: "birth", ward: d?.name }, `ওয়ার্ড ${d?.name} — জন্ম নিবন্ধন`)} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    ledger: {
      available: stats.recentLedger.length > 0,
      fullWidth: true,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-emerald-500/10 via-card to-rose-500/10 border-emerald-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 h-32 w-32 rounded-full bg-rose-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-emerald-600 to-rose-600 bg-clip-text text-transparent">
            <Wallet className="h-4 w-4 text-emerald-600" /> গত ১৪ দিনের আয় ও খরচ
          </h3>
          <div className="relative h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.recentLedger}>
                <defs>
                  <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                  <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f43f5e" />
                    <stop offset="100%" stopColor="#fb7185" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip formatter={(v: number) => tk(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Legend />
                <Bar dataKey="income" name="আয়" fill="url(#gradIncome)" radius={[4, 4, 0, 0]} style={{ cursor: "pointer" }}
                  onClick={(d: any) => {
                    const date = (d?.payload?.date || "").replace(/\//g, "-");
                    const yr = new Date().getFullYear();
                    openDrill({ kind: "ledger", date: date ? `${yr}-${date}` : undefined }, `${d?.payload?.date} — লেজার`);
                  }} />
                <Bar dataKey="expense" name="খরচ" fill="url(#gradExpense)" radius={[4, 4, 0, 0]} style={{ cursor: "pointer" }}
                  onClick={(d: any) => {
                    const date = (d?.payload?.date || "").replace(/\//g, "-");
                    const yr = new Date().getFullYear();
                    openDrill({ kind: "ledger", date: date ? `${yr}-${date}` : undefined }, `${d?.payload?.date} — লেজার`);
                  }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    appsKpi: {
      available: stats.appsTotal > 0,
      fullWidth: true,
      node: (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="মোট আবেদন" value={bn(stats.appsTotal)} icon={<ClipboardList className="h-5 w-5" />} hint={`আজ ${bn(stats.appsToday)} টি`} tone="indigo" />
          <Kpi label="ডেলিভারি হয়েছে" value={bn(stats.appsDelivered)} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
          <Kpi label="অপেক্ষমাণ" value={bn(stats.appsPending)} icon={<Clock className="h-5 w-5" />} tone="danger" />
          <Kpi label="আবেদন ধরন" value={bn(stats.appsByType.length)} icon={<FileText className="h-5 w-5" />} hint="ভিন্ন ভিন্ন" tone="violet" />
        </div>
      ),
    },
    ledgerTrend: {
      available: stats.ledgerTrend.length > 0,
      fullWidth: true,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-violet-500/10 via-card to-cyan-500/10 border-violet-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-violet-600 to-cyan-600 bg-clip-text text-transparent">
            <TrendingUp className="h-4 w-4 text-violet-600" /> গত ১৪ দিনের নিট মুনাফা প্রবণতা
          </h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.ledgerTrend}>
                <defs>
                  <linearGradient id="gradNet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.7} />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip formatter={(v: number) => tk(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Area type="monotone" dataKey="net" name="নিট" stroke="#8b5cf6" strokeWidth={2} fill="url(#gradNet)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    birthGender: {
      available: stats.birthByGender.length > 0,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-amber-500/10 via-card to-pink-500/10 border-amber-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-pink-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-amber-600 to-pink-600 bg-clip-text text-transparent">
            <BabyIcon className="h-4 w-4 text-amber-600" /> জন্ম নিবন্ধন লিঙ্গ অনুপাত
          </h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.birthByGender} dataKey="value" nameKey="name" outerRadius={80}
                  label={(e) => `${e.name}: ${bn(Number(e.value))}`}>
                  {stats.birthByGender.map((_, i) => (<Cell key={i} fill={["#f59e0b", "#ec4899", "#a78bfa"][i % 3]} />))}
                </Pie>
                <Tooltip formatter={(v: number) => bn(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    appStatus: {
      available: stats.appsByStatus.length > 0,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-sky-500/10 via-card to-emerald-500/10 border-sky-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent">
            <ClipboardList className="h-4 w-4 text-sky-600" /> আবেদনের অবস্থা
          </h3>
          <div className="relative h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.appsByStatus} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2}
                  label={(e) => `${e.name}: ${bn(Number(e.value))}`}>
                  {stats.appsByStatus.map((_, i) => (
                    <Cell key={i} fill={["#0ea5e9", "#6366f1", "#a78bfa", "#f59e0b", "#10b981", "#ec4899"][i % 6]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => bn(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
    appTypes: {
      available: stats.appsByType.length > 0,
      fullWidth: true,
      node: (
        <div className="card-premium relative overflow-hidden p-5 bg-gradient-to-br from-fuchsia-500/10 via-card to-indigo-500/10 border-fuchsia-500/30">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <h3 className="relative mb-2 flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-fuchsia-600 to-indigo-600 bg-clip-text text-transparent">
            <FileText className="h-4 w-4 text-fuchsia-600" /> শীর্ষ আবেদন ধরন
          </h3>
          <div className="relative h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.appsByType} layout="vertical" margin={{ left: 12, right: 12 }}>
                <defs>
                  <linearGradient id="gradAppType" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#d946ef" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} width={140} />
                <Tooltip formatter={(v: number) => bn(v)}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                <Bar dataKey="value" fill="url(#gradAppType)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ),
    },
  };

  const visibleWidgets = config.filter((w) => w.visible && widgets[w.id]?.available);
  const anyVisible = visibleWidgets.length > 0;

  return (
    <>
    <section className="space-y-5">
      <div className="flex items-center justify-end gap-2">
        {loading && <span className="text-xs text-muted-foreground animate-pulse">লোড হচ্ছে…</span>}
        <button
          onClick={() => setCustomizeOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
        >
          <Settings2 className="h-3.5 w-3.5" /> কাস্টমাইজ
        </button>
      </div>

      {anyVisible ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleWidgets.map((w) => {
            const def = widgets[w.id];
            return (
              <div key={w.id} className={def.fullWidth ? "lg:col-span-2" : ""}>
                {def.node}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card-premium p-6 text-center text-sm text-muted-foreground">
          সব উইজেট লুকানো রয়েছে। "কাস্টমাইজ" থেকে দৃশ্যমান করুন।
        </div>
      )}
      {!loading && stats.taxTotal === 0 && stats.voterCount === 0 && stats.birthCount === 0 && (
        <div className="card-premium p-8 text-center text-sm text-muted-foreground">
          এখনো কোনো ডেটা নেই। জন্ম নিবন্ধন, ভোটার তালিকা বা ট্যাক্স আপলোড করলে এখানে চার্ট দেখাবে।
        </div>
      )}
    </section>

    <DrilldownSheet
      open={!!drill}
      onOpenChange={(v) => { if (!v) setDrill(null); }}
      filter={drill?.filter ?? null}
      title={drill?.title ?? ""}
    />
    <DashboardCustomize
      open={customizeOpen}
      onOpenChange={setCustomizeOpen}
      config={config}
      onChange={save}
    />
    </>
  );
}

function Kpi({
  label, value, icon, hint, tone, onClick,
}: {
  label: string; value: string; icon: React.ReactNode; hint?: string;
  tone?: "success" | "danger" | "indigo" | "violet";
  onClick?: () => void;
}) {
  const palette: Record<string, { bg: string; ring: string; icon: string; value: string; chip: string }> = {
    success: {
      bg: "bg-gradient-to-br from-emerald-500/15 via-card to-teal-500/10",
      ring: "border-emerald-500/40",
      icon: "bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30",
      value: "text-emerald-700 dark:text-emerald-300",
      chip: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    },
    danger: {
      bg: "bg-gradient-to-br from-rose-500/15 via-card to-orange-500/10",
      ring: "border-rose-500/40",
      icon: "bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/30",
      value: "text-rose-700 dark:text-rose-300",
      chip: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    },
    indigo: {
      bg: "bg-gradient-to-br from-indigo-500/15 via-card to-sky-500/10",
      ring: "border-indigo-500/40",
      icon: "bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-lg shadow-indigo-500/30",
      value: "text-indigo-700 dark:text-indigo-300",
      chip: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
    },
    violet: {
      bg: "bg-gradient-to-br from-violet-500/15 via-card to-fuchsia-500/10",
      ring: "border-violet-500/40",
      icon: "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30",
      value: "text-violet-700 dark:text-violet-300",
      chip: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
    },
  };
  const p = palette[tone ?? "indigo"];
  const Tag: any = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`card-premium relative overflow-hidden p-4 text-left ${p.bg} ${p.ring} ${onClick ? "cursor-pointer transition hover:-translate-y-0.5 hover:shadow-elegant" : ""}`}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[11px] font-medium text-muted-foreground">{label}</div>
          <div className={`mt-1 truncate font-mono text-lg font-bold sm:text-xl ${p.value}`}>{value}</div>
          {hint && <div className={`mt-1 inline-block truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.chip}`}>{hint}</div>}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${p.icon}`}>
          {icon}
        </div>
      </div>
    </Tag>
  );
}

export default AnalyticsDashboard;
