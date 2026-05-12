import { Link } from "@tanstack/react-router";
import { Wallet as WalletIcon, RefreshCw, Plus, Infinity as InfinityIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/hooks/use-wallet";

export function BalanceBadge() {
  const { wallet, balance, loading, isAdmin, refresh } = useWallet();

  const display = isAdmin
    ? "∞"
    : loading
      ? "…"
      : `৳${(wallet?.balance ?? 0).toFixed(0)}`;

  const low = !isAdmin && (wallet?.balance ?? 0) < 10;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`h-9 shrink-0 gap-1 rounded-full px-2.5 sm:px-3 ${low ? "border-destructive/40 text-destructive" : ""}`}
          aria-label="ব্যালেন্স দেখুন"
        >
          <WalletIcon className="h-4 w-4" />
          <span className="text-xs font-semibold tabular-nums sm:text-sm">{display}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-4">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-muted-foreground">বর্তমান ব্যালেন্স</div>
          <button
            onClick={() => refresh()}
            className="text-muted-foreground hover:text-foreground"
            aria-label="রিফ্রেশ"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          {isAdmin ? (
            <InfinityIcon className="h-7 w-7 text-primary" />
          ) : (
            <>
              <span className="text-2xl font-bold">৳{(wallet?.balance ?? 0).toFixed(2)}</span>
            </>
          )}
        </div>
        {!isAdmin && (
          <>
            <p className="mt-1 text-xs text-muted-foreground">
              দৈনিক চার্জ ৳২ • {balance >= 2 ? `≈${Math.floor(balance / 2)} দিন বাকি` : "ব্যালেন্স শেষ"}
            </p>
            <Button asChild size="sm" className="mt-3 w-full gap-1.5">
              <Link to="/recharge">
                <Plus className="h-4 w-4" /> রিচার্জ করুন
              </Link>
            </Button>
          </>
        )}
        {isAdmin && (
          <p className="mt-1 text-xs text-muted-foreground">এডমিন অ্যাকাউন্ট — কোনো চার্জ নেই</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
