import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Wallet, ClipboardList, BabyIcon, ScanLine, ShoppingCart, Package, TrendingDown, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProfile } from "@/hooks/use-profile";

export function BottomNav() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { profile } = useProfile();
  const isShop = profile?.account_type === "shop";

  const udyoktaItems = [
    { to: "/", label: "হোম", icon: Home, exact: true },
    { to: "/ledger", label: "হিসাব", icon: Wallet },
    { to: "/applications", label: "আবেদন", icon: ClipboardList },
    { to: "/birth", label: "জন্ম নিবন্ধন", icon: BabyIcon },
    { to: "/voters", label: "এনআইডি কার্ড", icon: ScanLine },
  ];

  const shopItems = [
    { to: "/shop", label: "ড্যাশবোর্ড", icon: Home, exact: true },
    { to: "/shop/sales", label: "বিক্রি", icon: ShoppingCart },
    { to: "/shop/products", label: "পণ্য", icon: Package },
    { to: "/shop/expenses", label: "খরচ", icon: TrendingDown },
    { to: "/shop/reports", label: "রিপোর্ট", icon: BarChart3 },
  ];

  const items = isShop ? shopItems : udyoktaItems;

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
              <item.icon className={cn("h-5 w-5 transition-transform", active && "scale-110")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
