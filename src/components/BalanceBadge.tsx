import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Wallet as WalletIcon, Plus } from "lucide-react";
import { useWallet } from "@/hooks/use-wallet";

export function BalanceBadge() {
  const { wallet, loading, isAdmin } = useWallet();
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

  // Empty state — direct link to recharge
  if (empty) {
    return (
      <Link
        to="/recharge"
        aria-label="রিচার্জ করুন"
        className="group flex h-10 shrink-0 items-center gap-2 rounded-full border border-destructive/30 bg-destructive/5 px-1.5 pl-3 backdrop-blur-md shadow-[0_0_20px_-5px_hsl(var(--destructive)/0.3)] transition-all duration-300 hover:border-destructive/50 hover:bg-destructive/10"
      >
        <WalletIcon className="h-4 w-4 text-destructive" />
        <span className="text-xs font-semibold text-destructive sm:text-sm">৳0</span>
        <span className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-destructive/15 text-destructive transition-all duration-300 group-hover:bg-destructive group-hover:text-destructive-foreground">
          <Plus className="h-4 w-4" strokeWidth={3} />
        </span>
      </Link>
    );
  }

  const tone = low
    ? "border-destructive/30 bg-destructive/5 hover:border-destructive/50 hover:bg-destructive/10 shadow-[0_0_20px_-5px_hsl(var(--destructive)/0.3)]"
    : "border-primary/20 bg-primary/[0.04] hover:border-primary/40 hover:bg-primary/10 shadow-[0_0_20px_-5px_hsl(var(--primary)/0.3)]";
  const iconTone = low ? "text-destructive" : "text-primary/80 group-hover:text-primary";
  const textTone = low ? "text-destructive" : "text-foreground/90 group-hover:text-foreground";

  return (
    <div className={`group flex h-10 shrink-0 items-center gap-1 rounded-full border pl-3 pr-1 backdrop-blur-md transition-all duration-300 ${tone}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "ব্যালেন্স লুকান" : "ব্যালেন্স দেখুন"}
        className="flex items-center gap-2"
      >
        <WalletIcon className={`h-4 w-4 transition-colors ${iconTone}`} />
        <span
          className={`text-xs font-semibold tabular-nums transition-colors sm:text-sm ${textTone}`}
        >
          {open ? (
            <span className="animate-in fade-in slide-in-from-left-1">{display}</span>
          ) : (
            <span className="hidden sm:inline">ব্যালেন্স দেখুন</span>
          )}
          {!open && <span className="sm:hidden">ব্যালেন্স</span>}
        </span>
      </button>
      {!isAdmin && (
        <Link
          to="/recharge"
          aria-label="ব্যালেন্স যোগ করুন"
          title="ব্যালেন্স যোগ করুন"
          className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary transition-all duration-300 hover:bg-primary hover:text-primary-foreground"
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
        </Link>
      )}
    </div>
  );
}

