import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  BarChart3, TrendingUp, Receipt, Wallet, AlertCircle, Loader2, Phone, Check, Calendar,
  Star, Activity, FileDown, Clock, FileText,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { useAuth } from "@/hooks/use-auth";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { bn, bnTk, type LedgerEntry } from "@/lib/applications";
import { exportListPdf } from "@/lib/list-pdf";

import { formatBnDate, bnMonthName } from "@/lib/utils";
export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "আয়ের রিপোর্ট — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "দিন/সপ্তাহ/মাস ভিত্তিক সেবা ও আয়ের রিপোর্ট, চার্ট এবং বকেয়ার তালিকা।" },
      { property: "og:title", content: "আয়ের রিপোর্ট — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "দিন/সপ্তাহ/মাস ভিত্তিক আয়ের রিপোর্ট ও চার্ট।" },
      { property: "og:url", content: "https://uddoktanetwork.com/reports" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/reports" }],
  }),
  component: () => <AccountGuard allow="udyokta"><ReportsPage /></AccountGuard>,
});

type Range = "week" | "month" | "year";

function todayISO(d = new Date()) {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, "0"); const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}
function shiftDays(base: Date, days: number) { const d = new Date(base); d.setDate(d.getDate() + days); return d; }
function startOfRange(r: Range): Date {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (r === "week") return shiftDays(d, -6);
  if (r === "month") return shiftDays(d, -29);
  return shiftDays(d, -364);
}

const PIE_COLORS = ["var(--primary)", "#10b981", "#6366f1", "#f59e0b", "#ec4899", "#06b6d4", "#84cc16", "#ef4444"];

export function ReportsPage({ embedded = false, onChanged }: { embedded?: boolean; onChanged?: () => void } = {}) {
  const { user } = useAuth();
  const [range, setRange] = usePersistentState<Range>("reports.range", "week");
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [dueAll, setDueAll] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const now0 = new Date();
  const [reportYear, setReportYear] = useState<number>(now0.getFullYear());
  const [reportMonth, setReportMonth] = useState<number>(now0.getMonth() + 1); // 1-12
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const start = todayISO(startOfRange(range));
      const [{ data: ranged, error: e1 }, { data: due, error: e2 }] = await Promise.all([
        supabase.from("ledger_entries").select("*").eq("user_id", user.id).gte("entry_date", start).order("entry_date", { ascending: true }),
        supabase.from("ledger_entries").select("*").eq("user_id", user.id).eq("kind", "service").eq("paid", false).order("entry_date", { ascending: false }),
      ]);
      if (e1) toast.error(e1.message);
      if (e2) toast.error(e2.message);
      setEntries((ranged ?? []) as LedgerEntry[]);
      setDueAll((due ?? []) as LedgerEntry[]);
      setLoading(false);
    })();
  }, [user, range]);

  const summary = useMemo(() => {
    let income = 0, govt = 0, expense = 0, services = 0;
    for (const e of entries) {
      if (e.kind === "service") {
        income += Number(e.customer_fee) * e.quantity;
        govt += Number(e.govt_fee) * e.quantity;
        services += e.quantity;
      } else expense += Number(e.expense_amount);
    }
    return { income, govt, expense, services, net: income - govt - expense };
  }, [entries]);

  const dueTotal = useMemo(() => dueAll.reduce((s, e) => s + Number(e.due_amount), 0), [dueAll]);

  // Time-bucketed data for chart
  const trend = useMemo(() => {
    const map = new Map<string, { date: string; net: number; income: number; expense: number }>();
    const start = startOfRange(range);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let d = new Date(start); d <= today; d = shiftDays(d, 1)) {
      const key = todayISO(d);
      map.set(key, { date: key, net: 0, income: 0, expense: 0 });
    }
    for (const e of entries) {
      const row = map.get(e.entry_date); if (!row) continue;
      if (e.kind === "service") {
        const inc = Number(e.customer_fee) * e.quantity;
        row.income += inc;
        row.net += inc - Number(e.govt_fee) * e.quantity;
      } else {
        row.expense += Number(e.expense_amount);
        row.net -= Number(e.expense_amount);
      }
    }
    return [...map.values()].map((r) => ({
      ...r,
      label: formatBnDate(r.date),
    }));
  }, [entries, range]);

  // Service breakdown
  const breakdown = useMemo(() => {
    const map = new Map<string, { name: string; count: number; income: number }>();
    for (const e of entries) {
      if (e.kind !== "service") continue;
      const cur = map.get(e.label) ?? { name: e.label, count: 0, income: 0 };
      cur.count += e.quantity;
      cur.income += Number(e.customer_fee) * e.quantity;
      map.set(e.label, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [entries]);

  // Top service, busy day, monthly turnover (last 30 days regardless of range)
  const insights = useMemo(() => {
    const top = breakdown[0];
    const dayMap = new Map<string, { date: string; count: number; income: number }>();
    const monthMap = new Map<string, { month: string; income: number }>();
    const now = new Date();
    const since30 = shiftDays(now, -29); since30.setHours(0, 0, 0, 0);
    for (const e of entries) {
      if (e.kind !== "service") continue;
      const d = dayMap.get(e.entry_date) ?? { date: e.entry_date, count: 0, income: 0 };
      d.count += e.quantity;
      d.income += Number(e.customer_fee) * e.quantity;
      dayMap.set(e.entry_date, d);
      const ed = new Date(e.entry_date);
      if (ed >= since30) {
        const k = `${ed.getFullYear()}-${String(ed.getMonth() + 1).padStart(2, "0")}`;
        const m = monthMap.get(k) ?? { month: k, income: 0 };
        m.income += Number(e.customer_fee) * e.quantity;
        monthMap.set(k, m);
      }
    }
    const busiest = [...dayMap.values()].sort((a, b) => b.count - a.count)[0];
    const monthlyTurnover = [...monthMap.values()].reduce((s, m) => s + m.income, 0);
    return { top, busiest, monthlyTurnover };
  }, [breakdown, entries]);

  // Peak hours: bucket by hour-of-day from created_at (service entries) — show in 12-hour Bengali format
  const peakHours = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0, income: 0 }));
    for (const e of entries) {
      if (e.kind !== "service") continue;
      const h = new Date(e.created_at).getHours();
      buckets[h].count += e.quantity;
      buckets[h].income += Number(e.customer_fee) * e.quantity;
    }
    const fmt = (h: number) => {
      const period = h < 4 ? "রাত" : h < 12 ? "সকাল" : h < 16 ? "দুপুর" : h < 19 ? "বিকাল" : h < 22 ? "সন্ধ্যা" : "রাত";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${bn(h12)} ${period}`;
    };
    return buckets.map((b) => ({ ...b, label: fmt(b.hour) }));
  }, [entries]);

  // Service profit (customer_fee - govt_fee) — most profitable services
  const profitable = useMemo(() => {
    const map = new Map<string, { name: string; count: number; profit: number; income: number }>();
    for (const e of entries) {
      if (e.kind !== "service") continue;
      const cur = map.get(e.label) ?? { name: e.label, count: 0, profit: 0, income: 0 };
      const inc = Number(e.customer_fee) * e.quantity;
      const gv = Number(e.govt_fee) * e.quantity;
      cur.count += e.quantity;
      cur.income += inc;
      cur.profit += inc - gv;
      map.set(e.label, cur);
    }
    return [...map.values()].sort((a, b) => b.profit - a.profit);
  }, [entries]);

  // Year-over-year: compare last 30 days income vs previous 30 days, vs same period last year
  const [yoyData, setYoyData] = useState<{ today: number; yesterday: number; thisMonth: number; lastMonth: number; thisYearMTD: number; lastYearSamePeriod: number } | null>(null);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const now = new Date();
      const today = todayISO(now);
      const yest = todayISO(shiftDays(now, -1));
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      const lmS = todayISO(lastMonthStart), lmE = todayISO(lastMonthEnd);
      const lyS = `${now.getFullYear() - 1}-01-01`;
      const lyE = `${now.getFullYear() - 1}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const tyS = `${now.getFullYear()}-01-01`;
      const { data } = await supabase.from("ledger_entries").select("entry_date,kind,customer_fee,quantity").eq("user_id", user.id).eq("kind", "service").gte("entry_date", lyS);
      const sum = (from: string, to: string) =>
        (data ?? []).filter((r) => r.entry_date >= from && r.entry_date <= to)
          .reduce((s, r) => s + Number(r.customer_fee) * (r.quantity ?? 1), 0);
      setYoyData({
        today: sum(today, today),
        yesterday: sum(yest, yest),
        thisMonth: sum(monthStart, today),
        lastMonth: sum(lmS, lmE),
        thisYearMTD: sum(tyS, today),
        lastYearSamePeriod: sum(lyS, lyE),
      });
    })();
  }, [user, entries]);

  const generateAnnualTaxStatement = async () => {
    if (!user) return;
    const y = reportYear;
    const start = `${y}-01-01`, end = `${y}-12-31`;
    const { data, error } = await supabase
      .from("ledger_entries").select("*")
      .eq("user_id", user.id).gte("entry_date", start).lte("entry_date", end);
    if (error) { toast.error(error.message); return; }
    const yearEntries = (data ?? []) as LedgerEntry[];
    const monthly = Array.from({ length: 12 }, (_, i) => ({
      month: bnMonthName(i),
      services: 0, income: 0, govt: 0, expense: 0, net: 0,
    }));
    let totalSvc = 0, totalInc = 0, totalGovt = 0, totalExp = 0;
    for (const e of yearEntries) {
      const m = new Date(e.entry_date).getMonth();
      if (e.kind === "service") {
        const inc = Number(e.customer_fee) * e.quantity;
        const gv = Number(e.govt_fee) * e.quantity;
        monthly[m].services += e.quantity;
        monthly[m].income += inc;
        monthly[m].govt += gv;
        totalSvc += e.quantity; totalInc += inc; totalGovt += gv;
      } else {
        monthly[m].expense += Number(e.expense_amount);
        totalExp += Number(e.expense_amount);
      }
    }
    monthly.forEach((m) => { m.net = m.income - m.govt - m.expense; });
    const grandNet = totalInc - totalGovt - totalExp;
    const summaryHtml = `
      <table style="margin-bottom:10px;font-size:11px">
        <tr><td class="label" style="width:40%;background:#f7faf8;font-weight:700">প্রতিবেদনের বছর</td><td>${y.toLocaleString("bn-BD", { useGrouping: false })}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">মোট সেবা প্রদান</td><td>${bn(totalSvc)} টি</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">মোট আয় (গ্রাহক ফি)</td><td>${bnTk(totalInc)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">মোট সরকারি ফি</td><td>${bnTk(totalGovt)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">মোট খরচ</td><td>${bnTk(totalExp)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">নিট বার্ষিক আয়</td><td><b style="font-size:13px">${bnTk(grandNet)}</b></td></tr>
      </table>`;
    const totalRow = { month: "মোট", services: totalSvc, income: totalInc, govt: totalGovt, expense: totalExp, net: grandNet };
    exportListPdf({
      title: `বার্ষিক আয়কর/ইনকাম স্টেটমেন্ট — ${y.toLocaleString("bn-BD", { useGrouping: false })}`,
      subtitle: "বার্ষিক আয়কর রিটার্ন দাখিলের সহায়ক প্রতিবেদন",
      orientation: "portrait",
      signatureCount: 2,
      extraTopHtml: summaryHtml,
      columns: [
        { key: "month", label: "মাস", width: "20%" },
        { key: "services", label: "সেবা", width: "12%", render: (r) => bn((r as typeof totalRow).services) },
        { key: "income", label: "আয়", width: "17%", render: (r) => bnTk((r as typeof totalRow).income) },
        { key: "govt", label: "সরকারি ফি", width: "17%", render: (r) => bnTk((r as typeof totalRow).govt) },
        { key: "expense", label: "খরচ", width: "17%", render: (r) => bnTk((r as typeof totalRow).expense) },
        { key: "net", label: "নিট আয়", width: "17%", render: (r) => bnTk((r as typeof totalRow).net) },
      ],
      rows: [...monthly, totalRow],
    });
  };

  const generateMonthlyReport = async () => {
    if (!user) return;
    const y = reportYear, m = reportMonth;
    const start = `${y}-${String(m).padStart(2, "0")}-01`;
    const endDate = new Date(y, m, 0); // last day of month
    const end = `${y}-${String(m).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;
    const monthName = bnMonthName(m - 1);

    const { data, error } = await supabase
      .from("ledger_entries").select("*")
      .eq("user_id", user.id)
      .gte("entry_date", start).lte("entry_date", end);
    if (error) { toast.error(error.message); return; }
    const monthEntries = (data ?? []) as LedgerEntry[];

    const svcMap = new Map<string, { name: string; count: number; customer: number; govt: number }>();
    let income = 0, govt = 0, expense = 0, services = 0;
    for (const e of monthEntries) {
      if (e.kind === "service") {
        const inc = Number(e.customer_fee) * e.quantity;
        const gv = Number(e.govt_fee) * e.quantity;
        income += inc; govt += gv; services += e.quantity;
        const cur = svcMap.get(e.label) ?? { name: e.label, count: 0, customer: 0, govt: 0 };
        cur.count += e.quantity; cur.customer += inc; cur.govt += gv;
        svcMap.set(e.label, cur);
      } else expense += Number(e.expense_amount);
    }
    const rows = [...svcMap.values()].sort((a, b) => b.count - a.count);
    const totalRow = { name: "মোট", count: services, customer: income, govt, net: income - govt };
    const summaryHtml = `
      <table style="margin-bottom:10px;font-size:11px">
        <tr><td class="label" style="width:30%;background:#f7faf8;font-weight:700">প্রতিবেদনের মাস</td><td>${monthName}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">মোট সেবা</td><td>${bn(services)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">মোট আয় (গ্রাহক ফি)</td><td>${bnTk(income)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">সরকারি ফি</td><td>${bnTk(govt)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">খরচ</td><td>${bnTk(expense)}</td></tr>
        <tr><td class="label" style="background:#f7faf8;font-weight:700">নিট আয়</td><td><b>${bnTk(income - govt - expense)}</b></td></tr>
      </table>`;
    exportListPdf({
      title: `মাসিক প্রতিবেদন — ${monthName}`,
      subtitle: "ইউনিয়ন পরিষদে দাখিলের জন্য সেবা ও আয়ের সারসংক্ষেপ",
      orientation: "portrait",
      signatureCount: 3,
      extraTopHtml: summaryHtml,
      columns: [
        { key: "name", label: "সেবার নাম", width: "40%" },
        { key: "count", label: "সংখ্যা", width: "12%", render: (r) => bn((r as typeof totalRow).count) },
        { key: "customer", label: "গ্রাহক ফি", width: "16%", render: (r) => bnTk((r as typeof totalRow).customer) },
        { key: "govt", label: "সরকারি ফি", width: "16%", render: (r) => bnTk((r as typeof totalRow).govt) },
        { key: "net", label: "নিট", width: "16%", render: (r) => bnTk(((r as typeof totalRow).customer) - ((r as typeof totalRow).govt)) },
      ],
      rows: [...rows.map((r) => ({ ...r, net: r.customer - r.govt })), totalRow],
    });
    setShowMonthPicker(false);
  };

  const markPaid = async (id: string) => {
    const target = dueAll.find((e) => e.id === id); if (!target) return;
    const entry = dueAll.find((e) => e.id === id);
    const { error } = entry?.application_id
      ? await supabase.from("applications").update({ paid: true }).eq("id", entry.application_id)
      : await supabase.from("ledger_entries").update({ paid: true, due_amount: 0 }).eq("id", id);
    if (error) return toast.error(error.message);
    setDueAll((p) => p.filter((e) => e.id !== id));
    onChanged?.();
    toast.success("পরিশোধিত হিসেবে চিহ্নিত");
  };

  return (
    <div className="space-y-6">
      <section className={embedded ? "border-b border-border pb-4" : "hero-mesh relative rounded-3xl px-5 py-7 shadow-glow sm:px-8 sm:py-10"}>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className={embedded ? "hidden" : "flex items-center gap-3"}>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15 backdrop-blur">
              <BarChart3 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">আয়ের রিপোর্ট</h1>
              <p className="mt-0.5 text-sm opacity-90">দিন/সপ্তাহ/মাস ভিত্তিক সেবা, ফি ও বকেয়ার বিশ্লেষণ</p>
            </div>
          </div>
          <div className={embedded ? "flex items-center gap-1" : "flex items-center gap-1 rounded-xl bg-primary-foreground/15 p-1 backdrop-blur"}>
            {(["week", "month", "year"] as Range[]).map((r) => (
              <Button key={r} onClick={() => setRange(r)} size="sm" variant={range === r ? "default" : "ghost"}>
                {r === "week" ? "৭ দিন" : r === "month" ? "৩০ দিন" : "১ বছর"}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="মোট আয়" value={bnTk(summary.income)} icon={<TrendingUp className="h-4 w-4" />} tone="emerald" />
        <Tile label="সরকারি ফি" value={bnTk(summary.govt)} icon={<Receipt className="h-4 w-4" />} tone="indigo" />
        <Tile label="খরচ" value={bnTk(summary.expense)} icon={<Wallet className="h-4 w-4" />} tone="amber" />
        <Tile label="মোট বকেয়া" value={bnTk(dueTotal)} icon={<AlertCircle className="h-4 w-4" />} tone="rose" />
      </div>

      <div className="card-premium p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-muted-foreground">নিট আয় ({range === "week" ? "৭ দিন" : range === "month" ? "৩০ দিন" : "১ বছর"})</div>
            <div className="mt-0.5 text-2xl font-bold sm:text-3xl">{bnTk(summary.net)}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">{bn(summary.services)} টি সেবা প্রদান</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setShowMonthPicker(true)} className="gap-2" variant="outline">
              <FileDown className="h-4 w-4" /> মাসিক UP রিপোর্ট
            </Button>
            <Button onClick={generateAnnualTaxStatement} className="gap-2">
              <FileText className="h-4 w-4" /> বার্ষিক ট্যাক্স স্টেটমেন্ট ({reportYear.toLocaleString("bn-BD", { useGrouping: false })})
            </Button>
          </div>
        </div>
      </div>

      {yoyData && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <YoyTile label="আজ vs গতকাল" current={yoyData.today} previous={yoyData.yesterday} />
          <YoyTile label="এই মাস vs গত মাস" current={yoyData.thisMonth} previous={yoyData.lastMonth} />
          <YoyTile label="এই বছর vs গত বছর (YTD)" current={yoyData.thisYearMTD} previous={yoyData.lastYearSamePeriod} />
        </div>
      )}

      {showMonthPicker && (
        <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/50" onClick={() => setShowMonthPicker(false)}>
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              <div>
                <div className="text-sm font-bold">মাস ও বছর সিলেক্ট করুন</div>
                <div className="text-[11px] text-muted-foreground">যে মাসের রিপোর্ট তৈরি করতে চান</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">মাস</label>
                <select value={reportMonth} onChange={(e) => setReportMonth(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>{bnMonthName(m - 1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">বছর</label>
                <select value={reportYear} onChange={(e) => setReportYear(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary">
                  {Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i).map((y) => (
                    <option key={y} value={y}>{y.toLocaleString("bn-BD", { useGrouping: false })}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2 border-t border-border pt-4">
              <button onClick={() => setShowMonthPicker(false)} className="rounded-lg border border-border px-4 py-2 text-sm">বাতিল</button>
              <Button onClick={generateMonthlyReport} className="gap-2">
                <FileDown className="h-4 w-4" /> তৈরি করুন
              </Button>
            </div>
          </div>
        </div>
      )}


      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <InsightTile
          icon={<Star className="h-4 w-4" />}
          tone="emerald"
          label="সেরা সেবা"
          primary={insights.top?.name ?? "—"}
          secondary={insights.top ? `${bn(insights.top.count)} বার · ${bnTk(insights.top.income)}` : "এই সময়ে সেবা নেই"}
        />
        <InsightTile
          icon={<Activity className="h-4 w-4" />}
          tone="indigo"
          label="ব্যস্ত দিন"
          primary={insights.busiest ? formatBnDate(insights.busiest.date) : "—"}
          secondary={insights.busiest ? `${bn(insights.busiest.count)} টি সেবা · ${bnTk(insights.busiest.income)}` : "এই সময়ে সেবা নেই"}
        />
        <InsightTile
          icon={<TrendingUp className="h-4 w-4" />}
          tone="amber"
          label="মাসিক টার্নওভার (৩০ দিন)"
          primary={bnTk(insights.monthlyTurnover)}
          secondary="গ্রাহক ফি — সব সেবা"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : (
        <Tabs defaultValue="trend" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="trend">প্রবণতা</TabsTrigger>
            <TabsTrigger value="breakdown">সেবা</TabsTrigger>
            <TabsTrigger value="peak">ব্যস্ত সময়</TabsTrigger>
            <TabsTrigger value="profit">লাভজনক</TabsTrigger>
            <TabsTrigger value="due">বকেয়া ({bn(dueAll.length)})</TabsTrigger>
          </TabsList>

          <TabsContent value="trend" className="mt-4">
            <div className="card-premium p-3 sm:p-5">
              <div className="mb-2 text-sm font-semibold">দৈনিক আয় / খরচ</div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                      formatter={(v: number, n) => [bnTk(v), n === "income" ? "আয়" : n === "expense" ? "খরচ" : "নিট"]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} formatter={(v) => v === "income" ? "আয়" : v === "expense" ? "খরচ" : "নিট"} />
                    <Bar dataKey="income" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="breakdown" className="mt-4 space-y-4">
            {breakdown.length === 0 ? (
              <Empty text="এই সময়ে কোনো সেবা নেই" />
            ) : (
              <>
                <div className="card-premium p-3 sm:p-5">
                  <div className="mb-2 text-sm font-semibold">সেবার অনুপাত</div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={breakdown} dataKey="count" nameKey="name" outerRadius={90} label={(e) => `${e.name}: ${bn(e.count)}`}>
                          {breakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v: number) => bn(v)} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card-premium overflow-hidden">
                  <div className="border-b border-border px-4 py-2.5 text-sm font-semibold">সেবার বিস্তারিত</div>
                  <div className="divide-y divide-border">
                    {breakdown.map((s, i) => (
                      <div key={s.name} className="flex items-center gap-3 px-4 py-3">
                        <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <div className="min-w-0 flex-1 truncate text-sm">{s.name}</div>
                        <div className="shrink-0 text-xs text-muted-foreground">{bn(s.count)} বার</div>
                        <div className="shrink-0 font-mono text-sm font-semibold">{bnTk(s.income)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="peak" className="mt-4">
            <div className="card-premium p-3 sm:p-5">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Clock className="h-4 w-4 text-primary" /> পিক আওয়ার (ঘণ্টা অনুসারে সেবা)
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={peakHours} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                      formatter={(v: number, n) => [n === "count" ? bn(v) + " টি" : bnTk(v), n === "count" ? "সেবা" : "আয়"]}
                    />
                    <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 text-[11px] text-muted-foreground">
                সবচেয়ে ব্যস্ত সময়ে স্টাফ বাড়ালে সেবা গতি বাড়ে।
              </div>
            </div>
          </TabsContent>

          <TabsContent value="profit" className="mt-4">
            {profitable.length === 0 ? (
              <Empty text="এই সময়ে কোনো সেবা নেই" />
            ) : (
              <div className="card-premium overflow-hidden">
                <div className="border-b border-border px-4 py-2.5 text-sm font-semibold">সবচেয়ে লাভজনক সেবা (গ্রাহক ফি − সরকারি ফি)</div>
                <div className="divide-y divide-border">
                  {profitable.map((s, i) => (
                    <div key={s.name} className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {bn(i + 1)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{s.name}</div>
                        <div className="text-[11px] text-muted-foreground">{bn(s.count)} বার · আয় {bnTk(s.income)}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-[10px] text-muted-foreground">নিট লাভ</div>
                        <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">{bnTk(s.profit)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="due" className="mt-4 space-y-2">
            {dueAll.length === 0 ? (
              <Empty text="কোনো বকেয়া নেই 🎉" />
            ) : (
              dueAll.map((e) => (
                <div key={e.id} className="card-premium flex items-center gap-3 p-3.5 sm:p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{e.label}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      {e.customer_name && <span>{e.customer_name}</span>}
                      {e.customer_phone && (
                        <a href={`tel:${e.customer_phone}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                          <Phone className="h-3 w-3" /> {e.customer_phone}
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatBnDate(e.entry_date)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400">{bnTk(Number(e.due_amount))}</div>
                  </div>
                  <Button size="sm" variant="outline" className="shrink-0 gap-1" onClick={() => markPaid(e.id)}>
                    <Check className="h-3.5 w-3.5" /> পরিশোধিত
                  </Button>
                </div>
              ))
            )}
            {dueAll.length > 0 && (
              <div className="card-premium flex items-center justify-between p-3.5 sm:p-4">
                <div className="text-sm font-semibold">মোট বকেয়া</div>
                <div className="font-mono text-lg font-bold text-rose-600 dark:text-rose-400">{bnTk(dueTotal)}</div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <div className="text-center text-xs text-muted-foreground">
        <Link to="/ledger" className="text-primary hover:underline">দৈনিক হিসাব পেজে যান</Link> · নতুন সেবা/খরচ যোগ করুন
      </div>
    </div>
  );
}

function Tile({ label, value, icon, tone }: { label: string; value: string; icon: React.ReactNode; tone: "emerald" | "indigo" | "amber" | "rose" }) {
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

function InsightTile({ label, primary, secondary, icon, tone }: { label: string; primary: string; secondary: string; icon: React.ReactNode; tone: "emerald" | "indigo" | "amber" }) {
  const map: Record<string, string> = {
    emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    indigo: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    amber: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  };
  return (
    <div className="card-premium p-4">
      <div className="flex items-start gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${map[tone]}`}>{icon}</div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-muted-foreground">{label}</div>
          <div className="mt-0.5 truncate text-base font-bold">{primary}</div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{secondary}</div>
        </div>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-border/70 p-8 text-center text-sm text-muted-foreground">{text}</div>;
}

function YoyTile({ label, current, previous }: { label: string; current: number; previous: number }) {
  const diff = current - previous;
  const pct = previous > 0 ? (diff / previous) * 100 : current > 0 ? 100 : 0;
  const up = diff >= 0;
  return (
    <div className="card-premium p-4">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-lg font-bold">{bnTk(current)}</div>
      <div className="mt-0.5 flex items-center justify-between text-[11px]">
        <span className="text-muted-foreground">পূর্বে: {bnTk(previous)}</span>
        <span className={up ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-rose-600 dark:text-rose-400"}>
          {up ? "▲" : "▼"} {bn(Math.abs(Math.round(pct)))}%
        </span>
      </div>
    </div>
  );
}
