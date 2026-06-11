import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { RequireAuth } from "@/components/RequireAuth";
import {
  Wallet, TrendingUp, TrendingDown, ClipboardList, Users, BabyIcon, ScanLine, Receipt,
  HandHeart, Globe, Wrench, BarChart3, Calendar, StickyNote, Sparkles, ArrowRight, Activity,
} from "lucide-react";

export const Route = createFileRoute("/udyokta")({
  head: () => ({
    meta: [
      { title: "উদ্যোক্তা ড্যাশবোর্ড — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "আজকের আয়, খরচ, আবেদন ও গ্রাহকের সারসংক্ষেপ এক জায়গায়।" },
      { property: "og:title", content: "উদ্যোক্তা ড্যাশবোর্ড" },
      { property: "og:description", content: "দৈনিক হিসাব, আবেদন ও গ্রাহকের আধুনিক ড্যাশবোর্ড।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <UdyoktaDashboard />
    </RequireAuth>
  ),
});

const bn = (n: number) => n.toLocaleString("bn-BD");
const tk = (n: number) => `৳ ${bn(Math.round(n))}`;

function UdyoktaDashboard() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [loading, setLoading] = useState(true);
  const [s, setS] = useState({ income: 0, expense: 0, dueTotal: 0, pendingApps: 0, totalApps: 0, customers: 0, todayServices: 0 });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [todayLedger, dues, apps, custs] = await Promise.all([
        supabase.from("ledger_entries").select("kind,customer_fee,quantity,amount").eq("user_id", user.id).eq("entry_date", today),
        supabase.from("ledger_entries").select("due_amount").eq("user_id", user.id).eq("kind", "service").eq("paid", false),
        supabase.from("applications").select("status").eq("user_id", user.id),
        supabase.from("customers").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      let income = 0, expense = 0, todayServices = 0;
      for (const r of (todayLedger.data ?? []) as any[]) {
        if (r.kind === "service") {
          income += Number(r.customer_fee || 0) * Number(r.quantity || 1);
          todayServices += 1;
        } else if (r.kind === "expense") {
          expense += Number(r.amount || 0);
        }
      }
      const dueTotal = (dues.data ?? []).reduce((sum, r: any) => sum + Number(r.due_amount || 0), 0);
      const allApps = (apps.data ?? []) as any[];
      const pendingApps = allApps.filter((a) => a.status !== "delivered" && a.status !== "cancelled").length;
      setS({
        income, expense, dueTotal,
        pendingApps, totalApps: allApps.length,
        customers: custs.count ?? 0,
        todayServices,
      });
      setLoading(false);
    })();
  }, [user]);

  const profit = s.income - s.expense;
  const name = profile?.full_name || profile?.email || "উদ্যোক্তা";

  const stats = [
    { to: "/ledger", label: "আজকের আয়", value: tk(s.income), icon: TrendingUp, tint: "from-emerald-500/20 to-emerald-500/5", accent: "text-emerald-600 dark:text-emerald-400", iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
    { to: "/ledger", label: "আজকের খরচ", value: tk(s.expense), icon: TrendingDown, tint: "from-rose-500/20 to-rose-500/5", accent: "text-rose-600 dark:text-rose-400", iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-400" },
    { to: "/reports", label: "মোট বাকি", value: tk(s.dueTotal), icon: Wallet, tint: "from-amber-500/20 to-amber-500/5", accent: "text-amber-600 dark:text-amber-400", iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
    { to: "/applications", label: "চলমান আবেদন", value: bn(s.pendingApps), icon: ClipboardList, tint: "from-sky-500/20 to-sky-500/5", accent: "text-sky-600 dark:text-sky-400", iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
    { to: "/customers", label: "মোট গ্রাহক", value: bn(s.customers), icon: Users, tint: "from-violet-500/20 to-violet-500/5", accent: "text-violet-600 dark:text-violet-400", iconBg: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
    { to: "/ledger", label: "আজকের সেবা", value: bn(s.todayServices), icon: Activity, tint: "from-indigo-500/20 to-indigo-500/5", accent: "text-indigo-600 dark:text-indigo-400", iconBg: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400" },
  ];

  const shortcuts = [
    { to: "/services", label: "সরকারি সেবা", icon: Globe, color: "#0ea5e9" },
    { to: "/birth", label: "জন্ম নিবন্ধন", icon: BabyIcon, color: "#ec4899" },
    { to: "/voters", label: "ভোটার / NID", icon: ScanLine, color: "#6366f1" },
    { to: "/tax", label: "ট্যাক্স / কর", icon: Receipt, color: "#dc2626" },
    { to: "/vgf", label: "ভি.জি.এফ", icon: HandHeart, color: "#e11d48" },
    { to: "/tools", label: "টুলস", icon: Wrench, color: "#64748b" },
    { to: "/events", label: "ক্যালেন্ডার", icon: Calendar, color: "#f97316" },
    { to: "/notes", label: "নোটপ্যাড", icon: StickyNote, color: "#eab308" },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-border/50 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6 shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">স্বাগতম</p>
              <h1 className="text-xl font-bold sm:text-2xl">{name}</h1>
              <p className="text-xs text-muted-foreground sm:text-sm">আপনার ব্যবসার আজকের সারসংক্ষেপ</p>
            </div>
          </div>
          <div className="rounded-2xl border border-border/60 bg-background/70 px-4 py-3 backdrop-blur">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">আজকের নিট</p>
            <p className={`text-2xl font-bold ${profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {loading ? "…" : tk(Math.abs(profit))}
            </p>
            <p className="text-[11px] text-muted-foreground">{profit >= 0 ? "লাভ" : "ক্ষতি"}</p>
          </div>
        </div>
      </section>

      {/* Stat tiles */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((t) => (
          <Link key={t.label} to={t.to} className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg">
            <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${t.tint} opacity-60`} />
            <div className="relative">
              <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${t.iconBg}`}>
                <t.icon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-xs font-medium text-muted-foreground">{t.label}</p>
              <p className={`text-xl font-bold ${t.accent}`}>{loading ? "…" : t.value}</p>
            </div>
          </Link>
        ))}
      </section>

      {/* Quick actions */}
      <section className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">দ্রুত কাজ</h2>
          <Link to="/reports" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <BarChart3 className="h-3.5 w-3.5" /> সম্পূর্ণ রিপোর্ট
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {shortcuts.map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="group flex flex-col items-center gap-2 rounded-xl border border-transparent bg-muted/30 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-border hover:bg-muted/60"
            >
              <span
                className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-110"
                style={{ backgroundColor: `${q.color}1f`, color: q.color }}
              >
                <q.icon className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium leading-tight">{q.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Primary CTAs */}
      <section className="grid gap-3 sm:grid-cols-2">
        <Link to="/ledger" className="group flex items-center justify-between rounded-2xl border border-border/60 bg-gradient-to-br from-emerald-500/10 to-transparent p-5 transition-all hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-lg">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">প্রতিদিনের হিসাব</p>
            <p className="mt-1 text-lg font-bold">নতুন এন্ট্রি যোগ করুন</p>
            <p className="text-xs text-muted-foreground">আজকের আয় ও খরচ লিপিবদ্ধ করুন</p>
          </div>
          <ArrowRight className="h-5 w-5 text-emerald-600 transition-transform group-hover:translate-x-1 dark:text-emerald-400" />
        </Link>
        <Link to="/applications" className="group flex items-center justify-between rounded-2xl border border-border/60 bg-gradient-to-br from-amber-500/10 to-transparent p-5 transition-all hover:-translate-y-0.5 hover:border-amber-500/40 hover:shadow-lg">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-amber-700 dark:text-amber-400">আবেদন ব্যবস্থাপনা</p>
            <p className="mt-1 text-lg font-bold">{loading ? "…" : `${bn(s.pendingApps)} টি চলমান`}</p>
            <p className="text-xs text-muted-foreground">আবেদন ট্র্যাক ও ডেলিভারি ম্যানেজ করুন</p>
          </div>
          <ArrowRight className="h-5 w-5 text-amber-600 transition-transform group-hover:translate-x-1 dark:text-amber-400" />
        </Link>
      </section>
    </div>
  );
}
