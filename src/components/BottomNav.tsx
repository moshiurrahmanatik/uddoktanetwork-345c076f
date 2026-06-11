import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Wallet, ClipboardList, BabyIcon, ScanLine, ShoppingCart, Package, TrendingDown, BarChart3, Briefcase, Users, FileText, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProfile } from "@/hooks/use-profile";

export function BottomNav() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { profile } = useProfile();
  const isShop = profile?.account_type === "shop";
  const isFreelancer = profile?.account_type === "freelancer";

  const udyoktaItems = [
    { to: "/udyokta", label: "ড্যাশবোর্ড", icon: Home, exact: true, color: "#2563eb" },
    { to: "/ledger", label: "হিসাব", icon: Wallet, color: "#16a34a" },
    { to: "/applications", label: "আবেদন", icon: ClipboardList, color: "#f59e0b" },
    { to: "/birth", label: "জন্ম নিবন্ধন", icon: BabyIcon, color: "#db2777" },
    { to: "/voters", label: "এনআইডি কার্ড", icon: ScanLine, color: "#9333ea" },
  ];

  const shopItems = [
    { to: "/dashboard", label: "ড্যাশবোর্ড", icon: Home, exact: true, color: "#2563eb" },
    { to: "/shop/sales", label: "বিক্রি", icon: ShoppingCart, color: "#16a34a" },
    { to: "/shop/products", label: "পণ্য", icon: Package, color: "#0ea5e9" },
    { to: "/shop/expenses", label: "খরচ", icon: TrendingDown, color: "#ef4444" },
    { to: "/shop/reports", label: "রিপোর্ট", icon: BarChart3, color: "#9333ea" },
  ];

  const freelancerItems = [
    { to: "/freelancer", label: "ড্যাশবোর্ড", icon: Home, exact: true, color: "#7c3aed" },
    { to: "/freelancer/projects", label: "প্রজেক্ট", icon: Briefcase, color: "#2563eb" },
    { to: "/freelancer/clients", label: "ক্লায়েন্ট", icon: Users, color: "#8b5cf6" },
    { to: "/freelancer/invoices", label: "ইনভয়েস", icon: FileText, color: "#16a34a" },
    { to: "/freelancer/time", label: "টাইম", icon: Clock, color: "#f59e0b" },
  ];

  const items = isFreelancer ? freelancerItems : isShop ? shopItems : udyoktaItems;

  const isActive = (p: string, exact = false) =>
    exact ? path === p : path === p || path.startsWith(p + "/");

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/85 backdrop-blur-lg md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)] pt-1">
        {items.map((item, i) => {
          const active = isActive(item.to, "exact" in item ? item.exact : false);
          return (
            <Link
              key={`${item.to}-${i}`}
              to={item.to}
              className={cn(
                "relative flex flex-col items-center gap-0.5 rounded-lg px-2 py-2 text-[10px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <span className="absolute -top-px left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />
              )}
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-lg transition-transform",
                  active && "scale-110",
                )}
                style={{ backgroundColor: `${item.color}22`, color: item.color }}
              >
                <item.icon className="h-4 w-4" />
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
