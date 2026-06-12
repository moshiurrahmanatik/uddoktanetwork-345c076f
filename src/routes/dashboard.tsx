import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Package, ShoppingCart, TrendingDown, Truck, BarChart3, AlertTriangle, DollarSign, Wallet, Users } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "দোকান ড্যাশবোর্ড — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "কম্পিউটার দোকানের দৈনিক বেচাকেনা, স্টক ও খরচের সারসংক্ষেপ।" },
      { property: "og:title", content: "দোকান ড্যাশবোর্ড" },
      { property: "og:description", content: "দৈনিক বেচাকেনা, স্টক ও খরচের সারাংশ এক জায়গায়।" },
      { property: "og:url", content: "https://uddoktanetwork.com/dashboard" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/dashboard" }],
  }),
  component: () => (
    <AccountGuard allow="shop">
      <ShopDashboard />
    </AccountGuard>
  ),
});

function ShopDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ todaySale: 0, todayExpense: 0, dueTotal: 0, lowStock: 0, productCount: 0, serviceCount: 0, supplierCount: 0, customerCount: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [sales, expenses, dues, products, suppliers, allSales] = await Promise.all([
        supabase.from("shop_sales").select("total,due").eq("sale_date", today),
        supabase.from("shop_expenses").select("amount").eq("expense_date", today),
        supabase.from("shop_sales").select("due").gt("due", 0),
        supabase.from("shop_products").select("id,stock,min_stock,kind").eq("active", true),
        supabase.from("shop_suppliers").select("id"),
        supabase.from("shop_sales").select("customer_name,customer_phone").limit(2000),
      ]);
      const todaySale = (sales.data ?? []).reduce((s, r: any) => s + Number(r.total || 0), 0);
      const todayExpense = (expenses.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0);
      const dueTotal = (dues.data ?? []).reduce((s, r: any) => s + Number(r.due || 0), 0);
      const allProducts = (products.data ?? []) as any[];
      const stockOnly = allProducts.filter((p) => (p.kind ?? "product") === "product");
      const lowStock = stockOnly.filter((p) => Number(p.stock) <= Number(p.min_stock)).length;
      const custKeys = new Set<string>();
      for (const r of (allSales.data ?? []) as any[]) {
        const phone = (r.customer_phone ?? "").trim();
        const name = (r.customer_name ?? "").trim();
        if (!phone && !name) continue;
        custKeys.add(phone || `name:${name.toLowerCase()}`);
      }
      setStats({
        todaySale, todayExpense, dueTotal, lowStock,
        productCount: stockOnly.length,
        serviceCount: allProducts.filter((p) => p.kind === "service").length,
        supplierCount: suppliers.data?.length ?? 0,
        customerCount: custKeys.size,
      });
      setLoading(false);
    })();
  }, [user]);

  const tiles = [
    { to: "/shop/sales", label: "আজকের বিক্রি", value: `৳ ${stats.todaySale.toLocaleString("bn-BD")}`, icon: ShoppingCart, color: "from-emerald-500 to-emerald-600" },
    { to: "/shop/expenses", label: "আজকের খরচ", value: `৳ ${stats.todayExpense.toLocaleString("bn-BD")}`, icon: TrendingDown, color: "from-rose-500 to-rose-600" },
    { to: "/shop/dues", label: "মোট বাকি", value: `৳ ${stats.dueTotal.toLocaleString("bn-BD")}`, icon: Wallet, color: "from-amber-500 to-amber-600" },
    { to: "/shop/customers", label: "গ্রাহক", value: stats.customerCount.toString(), icon: Users, color: "from-sky-500 to-sky-600" },
    { to: "/shop/products", label: "সেবা", value: stats.serviceCount.toString(), icon: Package, color: "from-violet-500 to-violet-600" },
    { to: "/shop/products", label: "পণ্য", value: stats.productCount.toString(), icon: Package, color: "from-indigo-500 to-indigo-600" },
    { to: "/shop/products", label: "লো-স্টক", value: stats.lowStock.toString(), icon: AlertTriangle, color: "from-orange-500 to-orange-600" },
    { to: "/shop/suppliers", label: "সাপ্লাইয়ার", value: stats.supplierCount.toString(), icon: Truck, color: "from-teal-500 to-teal-600" },
  ];

  const profit = stats.todaySale - stats.todayExpense;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">দোকান ড্যাশবোর্ড</h1>
        <p className="text-sm text-muted-foreground">আজকের বেচাকেনা ও স্টকের সারাংশ</p>
      </div>

      <Card className="p-5 bg-gradient-to-br from-primary/10 to-primary/5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">আজকের লাভ/ক্ষতি</p>
            <p className={`text-3xl font-bold ${profit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
              ৳ {Math.abs(profit).toLocaleString("bn-BD")}
            </p>
            <p className="text-xs text-muted-foreground">{profit >= 0 ? "লাভ" : "ক্ষতি"}</p>
          </div>
          <DollarSign className="h-12 w-12 text-primary/40" />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.label + t.to} to={t.to}>
            <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className={`mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br ${t.color} text-white`}>
                <t.icon className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">{t.label}</p>
              <p className="text-lg font-bold">{loading ? "…" : t.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="p-4">
        <p className="font-semibold mb-2">দ্রুত অ্যাকশন</p>
        <div className="flex flex-wrap gap-2">
          <Link to="/shop/sales" className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90">+ নতুন বিক্রি</Link>
          <Link to="/shop/products" className="rounded-lg border px-4 py-2 text-sm hover:bg-muted">+ সেবা / পণ্য</Link>
          <Link to="/shop/expenses" className="rounded-lg border px-4 py-2 text-sm hover:bg-muted">+ খরচ যোগ করুন</Link>
          <Link to="/shop/customers" className="rounded-lg border px-4 py-2 text-sm hover:bg-muted inline-flex items-center gap-1"><Users className="h-4 w-4" /> গ্রাহক</Link>
          <Link to="/shop/reports" className="rounded-lg border px-4 py-2 text-sm hover:bg-muted inline-flex items-center gap-1"><BarChart3 className="h-4 w-4" /> রিপোর্ট</Link>
          <Link to="/workspace" className="rounded-lg border px-4 py-2 text-sm hover:bg-muted">আমার ওয়ার্কস্পেস</Link>
        </div>
      </Card>
    </div>
  );
}
