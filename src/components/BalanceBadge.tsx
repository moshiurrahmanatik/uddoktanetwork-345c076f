import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Wallet as WalletIcon, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/hooks/use-wallet";

export function BalanceBadge() {
  const { wallet, balance, loading, isAdmin } = useWallet();
  const [open, setOpen] = useState(false);

  // Auto-hide balance after 4 seconds
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(false), 4000);
    return () => clearTimeout(t);
  }, [open]);

  const low = !isAdmin && (wallet?.balance ?? 0) < 10;
  const empty = !isAdmin && (wallet?.balance ?? 0) < 2;

  const display = isAdmin
    ? "∞"
    : loading
      ? "…"
      : `৳${(wallet?.balance ?? 0).toFixed(2)}`;

  // When empty, route directly to recharge
  if (empty) {
    return (
      <Button
        asChild
        variant="outline"
        size="sm"
        className="h-9 shrink-0 gap-1 rounded-full border-destructive/50 px-2.5 text-destructive sm:px-3"
      >
        <Link to="/recharge" aria-label="রিচার্জ করুন">
          <WalletIcon className="h-4 w-4" />
          <span className="text-xs font-semibold tabular-nums sm:text-sm">৳0</span>
          <Plus className="h-3.5 w-3.5" />
        </Link>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setOpen((v) => !v)}
      aria-label={open ? "ব্যালেন্স লুকান" : "ব্যালেন্স দেখুন"}
      aria-expanded={open}
      className={`h-9 shrink-0 gap-1 rounded-full px-2.5 transition-all sm:px-3 ${
        low ? "border-destructive/40 text-destructive" : ""
      } ${open ? "bg-primary/10 border-primary/40" : ""}`}
    >
      <WalletIcon className="h-4 w-4" />
      {open && (
        <span className="text-xs font-semibold tabular-nums animate-in fade-in slide-in-from-left-1 sm:text-sm">
          {display}
        </span>
      )}
    </Button>
  );
}
