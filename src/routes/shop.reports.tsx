import { createFileRoute } from "@tanstack/react-router";
import { AccountGate } from "@/components/AccountGate";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TrendingUp, TrendingDown, DollarSign, Wallet, FileSpreadsheet, Download, FileText, Banknote } from "lucide-react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { exportShopReport, printShopReportPdf } from "@/lib/shop-export";
import { toast } from "sonner";

export const Route = createFileRoute("/shop/reports")({
  head: () => ({ meta: [{ title: "লাভ-ক্ষতি রিপোর্ট — দোকান" }] }),
  component: () => (<AccountGate allow="shop"><ReportsPage /></AccountGate>),
});

type Range = "today" | "7d" | "30d" | "month" | "year" | "all" | "custom";

function getRangeStart(r: Range): string {
  const now = new Date();
  if (r === "today") return now.toISOString().slice(0, 10);
  if (r === "7d") { now.setDate(now.getDate() - 7); return now.toISOString().slice(0, 10); }
  if (r === "30d") { now.setDate(now.getDate() - 30); return now.toISOString().slice(0, 10); }
  if (r === "month") return now.toISOString().slice(0, 7) + "-01";
  if (r === "year") return now.getFullYear() + "-01-01";
  return "1970-01-01";
}

function todayStr() { return new Date().toISOString().slice(0, 10); }

function ReportsPage() {
  const { user } = useAuth();
  const [range, setRange] = usePersistentState<Range>("shop.reports.range", "30d");
  const [customFrom, setCustomFrom] = useState<string>(getRangeStart("month"));
  const [customTo, setCustomTo] = useState<string>(todayStr());
  const [data, setData] = useState({ sales: 0, expenses: 0, equipment: 0, cogs: 0, due: 0, salesCount: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const from = range === "custom" ? customFrom : getRangeStart(range);
  const to = range === "custom" ? customTo : todayStr();

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    (async () => {
      const [s, e, eq, tx] = await Promise.all([
        supabase.from("shop_sales").select("total,due").gte("sale_date", from).lte("sale_date", to),
        supabase.from("shop_expenses").select("amount").gte("expense_date", from).lte("expense_date", to),
        supabase.from("shop_equipment").select("price"),
        supabase.from("shop_consumable_txns").select("total_cost").eq("txn_type", "usage").gte("txn_date", from).lte("txn_date", to),
      ]);
      const sales = (s.data ?? []).reduce((a, r: any) => a + Number(r.total || 0), 0);
      const due = (s.data ?? []).reduce((a, r: any) => a + Number(r.due || 0), 0);
      const expenses = (e.data ?? []).reduce((a, r: any) => a + Number(r.amount || 0), 0);
      const equipment = (eq.data ?? []).reduce((a, r: any) => a + Number(r.price || 0), 0);
      const cogs = (tx.data ?? []).reduce((a, r: any) => a + Number(r.total_cost || 0), 0);
      setData({ sales, expenses, equipment, cogs, due, salesCount: s.data?.length ?? 0 });
      setLoading(false);
    })();
  }, [user, from, to]);

  const profit = data.sales - data.expenses - data.cogs;
  const ranges: { key: Range; label: string }[] = [
    { key: "today", label: "আজ" },
    { key: "7d", label: "৭ দিন" },
    { key: "30d", label: "৩০ দিন" },
    { key: "month", label: "এই মাস" },
    { key: "year", label: "এই বছর" },
    { key: "all", label: "সর্বমোট" },
    { key: "custom", label: "কাস্টম" },
  ];

  const doExport = async (scope: "all" | "sales" | "expenses") => {
    try {
      setExporting(true);
      await exportShopReport({ from, to }, scope);
      toast.success("Excel ডাউনলোড হয়েছে");
    } catch (e: any) {
      toast.error(e?.message ?? "ব্যর্থ");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">লাভ-ক্ষতি রিপোর্ট</h1>
        <p className="text-sm text-muted-foreground">দোকানের আয়-ব্যয়ের সারাংশ ও এক্সপোর্ট</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ranges.map((r) => (
          <button key={r.key} onClick={() => setRange(r.key)}
            className={`px-3 py-1.5 rounded-md text-xs ${range === r.key ? "bg-primary text-primary-foreground" : "border"}`}>
            {r.label}
          </button>
        ))}
      </div>

      {range === "custom" && (
        <Card className="p-3 grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-medium">শুরুর তারিখ</label>
            <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium">শেষ তারিখ</label>
            <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </div>
        </Card>
      )}

      <Card className="p-3 space-y-2 bg-muted/30">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
          <span className="text-sm font-medium flex-1">এক্সপোর্ট ({from} → {to})</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={exporting} onClick={() => doExport("sales")}>
            <Download className="h-3 w-3 mr-1" /> Excel: বিক্রয়
          </Button>
          <Button size="sm" variant="outline" disabled={exporting} onClick={() => doExport("expenses")}>
            <Download className="h-3 w-3 mr-1" /> Excel: খরচ
          </Button>
          <Button size="sm" disabled={exporting} onClick={() => doExport("all")}>
            <Download className="h-3 w-3 mr-1" /> Excel: পূর্ণ
          </Button>
          <Button size="sm" variant="secondary" onClick={() => printShopReportPdf({ from, to })}>
            <FileText className="h-3 w-3 mr-1" /> PDF রিপোর্ট
          </Button>
        </div>
      </Card>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <>
          <Card className={`p-5 bg-gradient-to-br ${profit >= 0 ? "from-emerald-500/10 to-emerald-500/5" : "from-rose-500/10 to-rose-500/5"}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">নেট লাভ/ক্ষতি (পরিচালন খরচ বাদে)</p>
                <p className={`text-3xl font-bold ${profit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  ৳ {Math.abs(profit).toLocaleString("bn-BD")}
                </p>
                <p className="text-xs text-muted-foreground">{profit >= 0 ? "লাভ" : "ক্ষতি"} • বিনিয়োগ বাদ</p>
              </div>
              <DollarSign className="h-12 w-12 text-primary/40" />
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card className="p-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 mb-2">
                <TrendingUp className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">মোট বিক্রয়</p>
              <p className="text-xl font-bold">৳ {data.sales.toLocaleString("bn-BD")}</p>
              <p className="text-[10px] text-muted-foreground">{data.salesCount} টি লেনদেন</p>
            </Card>
            <Card className="p-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 mb-2">
                <TrendingDown className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">পরিচালন খরচ (বিদ্যুৎ, ওয়াইফাই, ভাড়া…)</p>
              <p className="text-xl font-bold">৳ {data.expenses.toLocaleString("bn-BD")}</p>
            </Card>
            <Card className="p-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-500/10 text-fuchsia-600 mb-2">
                <TrendingDown className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">কাগজ/কালির খরচ (COGS)</p>
              <p className="text-xl font-bold">৳ {data.cogs.toLocaleString("bn-BD")}</p>
              <p className="text-[10px] text-muted-foreground">বিক্রি থেকে অটো হিসাব</p>
            </Card>
            <Card className="p-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 mb-2">
                <Banknote className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">যন্ত্রপাতির মূলধন</p>
              <p className="text-xl font-bold">৳ {data.equipment.toLocaleString("bn-BD")}</p>
              <p className="text-[10px] text-muted-foreground">লাভের হিসাব থেকে বাদ</p>
            </Card>
            <Card className="p-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 mb-2">
                <Wallet className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">গ্রাহকের বাকি</p>
              <p className="text-xl font-bold">৳ {data.due.toLocaleString("bn-BD")}</p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
