import { Link } from "@tanstack/react-router";
import { Wallet, Info } from "lucide-react";
import { useWallet } from "@/hooks/use-wallet";
import { DAILY_FEE } from "@/lib/wallet";

/**
 * Friendly, persistent reminder that the app charges a small daily fee.
 * Shows current balance and a quick recharge link. Hidden for admins.
 */
export function DailyChargeNotice({ compact = false }: { compact?: boolean }) {
  const { wallet, balance, isAdmin, loading } = useWallet();
  if (loading || isAdmin) return null;

  const low = balance < 10;
  const empty = balance < DAILY_FEE;

  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 sm:p-4 ${
        empty
          ? "border-destructive/40 bg-destructive/10"
          : low
          ? "border-amber-500/40 bg-amber-500/10"
          : "border-primary/30 bg-primary/5"
      }`}
      role="status"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          empty ? "bg-destructive/20 text-destructive" : low ? "bg-amber-500/20 text-amber-600" : "bg-primary/15 text-primary"
        }`}
      >
        <Wallet className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span>প্রতিদিন ৳{DAILY_FEE} সার্ভিস চার্জ</span>
          <span className="rounded-full bg-background/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            ব্যালেন্স: ৳{Number(wallet?.balance ?? 0).toFixed(2)}
          </span>
        </div>
        {!compact && (
          <p className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              অ্যাপ ব্যবহারের জন্য প্রতিদিন একবার ৳{DAILY_FEE} করে কেটে নেওয়া হয়। ব্যালেন্স শেষ হলে সার্ভিস বন্ধ হয়ে যাবে — আগেই রিচার্জ করে রাখুন।
            </span>
          </p>
        )}
      </div>
      <Link
        to="/recharge"
        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-card hover:opacity-90"
      >
        রিচার্জ
      </Link>
    </div>
  );
}
