import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { TrendingUp, TrendingDown, DollarSign, Wallet } from "lucide-react";
import { usePersistentState } from "@/hooks/use-persistent-state";

export const Route = createFileRoute("/shop/reports")({
  head: () => ({ meta: [{ title: "লাভ-ক্ষতি রিপোর্ট — দোকান" }] }),
  component: ReportsPage,
});

type Range = "today" | "7d" | "30d" | "month" | "all";

function getRangeStart(r: Range): string {
  const now = new Date();
  if (r === "today") return now.toISOString().slice(0, 10);
  if (r === "7d") { now.setDate(now.getDate() - 7); return now.toISOString().slice(0, 10); }
  if (r === "30d") { now.setDate(now.getDate() - 30); return now.toISOString().slice(0, 10); }
  if (r === "month") return now.toISOString().slice(0, 7) + "-01";
  return "1970-01-01";
}

function ReportsPage() {
  const { user } = useAuth();
  const [range, setRange] = usePersistentState<Range>("shop.reports.range", "30d");
  const [data, setData] = useState({ sales: 0, expenses: 0, due: 0, salesCount: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const start = getRangeStart(range);
    setLoading(true);
    (async () => {
      const [s, e] = await Promise.all([
        supabase.from("shop_sales").select("total,due").gte("sale_date", start),
        supabase.from("shop_expenses").select("amount").gte("expense_date", start),
      ]);
      const sales = (s.data ?? []).reduce((a, r: any) => a + Number(r.total || 0), 0);
      const due = (s.data ?? []).reduce((a, r: any) => a + Number(r.due || 0), 0);
      const expenses = (e.data ?? []).reduce((a, r: any) => a + Number(r.amount || 0), 0);
      setData({ sales, expenses, due, salesCount: s.data?.length ?? 0 });
      setLoading(false);
    })();
  }, [user, range]);

  const profit = data.sales - data.expenses;
  const ranges: { key: Range; label: string }[] = [
    { key: "today", label: "আজ" },
    { key: "7d", label: "৭ দিন" },
    { key: "30d", label: "৩০ দিন" },
    { key: "month", label: "এই মাস" },
    { key: "all", label: "সর্বমোট" },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">লাভ-ক্ষতি রিপোর্ট</h1>
        <p className="text-sm text-muted-foreground">দোকানের আয়-ব্যয়ের সারাংশ</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ranges.map((r) => (
          <button key={r.key} onClick={() => setRange(r.key)}
            className={`px-3 py-1.5 rounded-md text-xs ${range === r.key ? "bg-primary text-primary-foreground" : "border"}`}>
            {r.label}
          </button>
        ))}
      </div>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <>
          <Card className={`p-5 bg-gradient-to-br ${profit >= 0 ? "from-emerald-500/10 to-emerald-500/5" : "from-rose-500/10 to-rose-500/5"}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">নেট লাভ/ক্ষতি</p>
                <p className={`text-3xl font-bold ${profit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  ৳ {Math.abs(profit).toLocaleString("bn-BD")}
                </p>
                <p className="text-xs text-muted-foreground">{profit >= 0 ? "লাভ" : "ক্ষতি"}</p>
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
              <p className="text-xs text-muted-foreground">মোট খরচ</p>
              <p className="text-xl font-bold">৳ {data.expenses.toLocaleString("bn-BD")}</p>
            </Card>
            <Card className="p-4 col-span-2">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 mb-2">
                <Wallet className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">গ্রাহকের বাকি (এই সময়ে)</p>
              <p className="text-xl font-bold">৳ {data.due.toLocaleString("bn-BD")}</p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
