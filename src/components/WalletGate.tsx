import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Wallet as WalletIcon, RefreshCw, Sparkles, Clock, LifeBuoy, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useWallet } from "@/hooks/use-wallet";

const EXEMPT = ["/auth", "/reset-password", "/recharge", "/profile", "/help", "/about-developer", "/m", "/support", "/contact", "/ticket"];

export function WalletGate({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { loading, isAdmin, insufficient, balance, trialActive, trialDaysLeft, refresh } = useWallet();
  const toastedFor = useRef<string>("");

  useEffect(() => {
    if (loading || isAdmin) return;
    if (EXEMPT.some((p) => path.startsWith(p))) return;
    if (!insufficient) return;
    if (toastedFor.current === path) return;
    toastedFor.current = path;
    toast.info("ব্যালেন্স ফুরিয়ে এসেছে", {
      id: "wallet-locked",
      description: "অল্প রিচার্জেই সেবাটি আবার চালু হয়ে যাবে।",
      duration: 4500,
    });
  }, [path, insufficient, loading, isAdmin]);

  if (loading || isAdmin) return <>{children}</>;
  if (EXEMPT.some((p) => path.startsWith(p))) return <>{children}</>;

  if (insufficient) {
    const bal = (balance as number)?.toFixed(2) ?? "0.00";
    const statusLabel = trialActive
      ? `ফ্রি ট্রায়াল চালু — আর ${trialDaysLeft} দিন বাকি`
      : "ব্যালেন্স ফুরিয়ে এসেছে — অল্প রিচার্জেই সেবাটি আবার চালু হবে";

    const Icon = trialActive ? Clock : WalletIcon;
    const accent = trialActive ? "text-primary" : "text-primary";
    const accentBg = trialActive ? "bg-primary/10 border-primary/15" : "bg-primary/10 border-primary/15";
    const glowBg = trialActive ? "bg-primary/20" : "bg-primary/20";

    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="wallet-gate-title"
        aria-describedby="wallet-gate-desc"
        className="mx-auto flex w-full max-w-[420px] items-center justify-center px-4 py-5 sm:px-0"
      >
        <span className="sr-only" role="status" aria-live="polite">{statusLabel}</span>

        <div className="w-full animate-fade-in rounded-3xl border border-border/70 bg-card p-5 shadow-2xl shadow-muted/40 sm:rounded-[2rem] sm:p-8">
          {/* Status Badge */}
          <div className="mb-5 flex justify-center sm:mb-8">
            <div className="relative">
              <div aria-hidden="true" className={`absolute inset-0 scale-150 rounded-full opacity-60 blur-xl ${glowBg}`} />
              <div className={`relative flex h-16 w-16 items-center justify-center rounded-2xl border sm:h-20 sm:w-20 sm:rounded-3xl ${accentBg}`}>
                <Icon className={`h-7 w-7 sm:h-9 sm:w-9 ${accent}`} strokeWidth={2} aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="mb-5 space-y-2.5 text-center sm:mb-8 sm:space-y-3">
            <h1 id="wallet-gate-title" className="text-[19px] font-bold leading-snug tracking-tight text-foreground sm:text-2xl">
              {trialActive ? "ফ্রি ট্রায়াল সময় চলছে" : "একটু রিচার্জ করলেই আবার চালু"}
            </h1>
            <p id="wallet-gate-desc" className="mx-auto max-w-[32ch] px-1 text-[13.5px] leading-[1.7] text-muted-foreground sm:max-w-none sm:px-4 sm:text-sm sm:leading-relaxed">
              {trialActive
                ? `আপনার ফ্রি ট্রায়ালের আর ${trialDaysLeft} দিন বাকি। ট্রায়াল শেষে দৈনিক মাত্র ৳২ কেটে নেওয়া হবে।`
                : "আপনার ওয়ালেটে এই মুহূর্তে পর্যাপ্ত ব্যালেন্স নেই, তাই সেবাটি সাময়িকভাবে বিরতিতে আছে। ছোট্ট একটি রিচার্জেই সবকিছু আগের মতো চালু হয়ে যাবে।"}
            </p>
          </div>

          {/* Balance Card */}
          <div className="mb-5 flex w-full flex-col items-center rounded-2xl border border-border bg-muted/40 px-4 py-3.5 sm:mb-8 sm:p-5">
            <span className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:text-xs">
              বর্তমান ব্যালেন্স
            </span>
            <div
              className="flex items-baseline gap-1 text-[26px] font-bold leading-none tabular-nums text-foreground sm:text-3xl"
              aria-label={`বর্তমান ব্যালেন্স ${bal} টাকা`}
            >
              <span className="text-base font-medium sm:text-lg">৳</span>
              {bal}
            </div>
          </div>

          {/* Actions */}
          <div className="w-full space-y-2 sm:space-y-3">
            <Link
              to="/recharge"
              aria-label="রিচার্জ পেজে যান এবং সেবা আবার চালু করুন"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:py-4"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              ব্যালেন্স রিচার্জ করুন
            </Link>
            <button
              type="button"
              onClick={() => refresh()}
              aria-label="ওয়ালেট ব্যালেন্স আবার যাচাই করুন"
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:py-3"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              রিফ্রেশ করুন
            </button>
          </div>

          {/* Support Block */}
          <div className="mt-6 w-full border-t border-border pt-5 sm:mt-8 sm:pt-6">
            <div className="mb-2 grid grid-cols-3 gap-2">
              <Link
                to="/support"
                aria-label="সাপোর্ট পেজে যান"
                className="flex flex-col items-center gap-1 rounded-xl border border-transparent bg-muted/40 p-2.5 transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="text-[10px] font-semibold text-foreground">সাপোর্ট</span>
              </Link>
              <Link
                to="/ticket"
                aria-label="নতুন সাপোর্ট টিকিট খুলুন"
                className="flex flex-col items-center gap-1 rounded-xl border border-transparent bg-muted/40 p-2.5 transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <svg className="h-4 w-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 22h14a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v4"/><polyline points="14 2 14 8 20 8"/><path d="M3 15h6"/><path d="M3 12h6"/><path d="M3 18h6"/></svg>
                <span className="text-[10px] font-semibold text-foreground">টিকিট</span>
              </Link>
              <Link
                to="/contact"
                aria-label="যোগাযোগ পেজে যান"
                className="flex flex-col items-center gap-1 rounded-xl border border-transparent bg-muted/40 p-2.5 transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <svg className="h-4 w-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                <span className="text-[10px] font-semibold text-foreground">যোগাযোগ</span>
              </Link>
            </div>
            <Link
              to="/help"
              aria-label="সাহায্য কেন্দ্রে যান"
              className="group flex items-center justify-between rounded-xl border border-transparent bg-muted/30 px-3 py-2.5 transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-xs font-medium text-muted-foreground">সাহায্য প্রয়োজন? আমরা সাথে আছি</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
