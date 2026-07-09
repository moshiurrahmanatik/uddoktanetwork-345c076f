import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Wallet as WalletIcon, Lock, ArrowRight, RefreshCw, ShieldAlert, Sparkles, Clock, LifeBuoy } from "lucide-react";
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
    toast.error("ফিচারটি লক — ব্যালেন্স শেষ", {
      id: "wallet-locked",
      description: "ব্যবহার চালিয়ে যেতে রিচার্জ করুন।",
      duration: 4500,
    });
  }, [path, insufficient, loading, isAdmin]);

  if (loading || isAdmin) return <>{children}</>;
  if (EXEMPT.some((p) => path.startsWith(p))) return <>{children}</>;

  if (insufficient) {
    const bal = (balance as number)?.toFixed(2) ?? "0.00";
    const statusLabel = trialActive
      ? `ফ্রি ট্রায়াল চালু — আর ${trialDaysLeft} দিন বাকি`
      : "অ্যাকাউন্ট লক — ব্যালেন্স শেষ, রিচার্জ প্রয়োজন";
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="wallet-gate-title"
        aria-describedby="wallet-gate-desc"
        aria-live="assertive"
        className="mx-auto w-full max-w-md animate-fade-in px-3 sm:px-0"
      >
        <span className="sr-only" role="status" aria-live="polite">{statusLabel}</span>
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl sm:rounded-[2rem]">
          {/* Top hero band */}
          <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4 pb-12 pt-8 text-center sm:px-6 sm:pb-14 sm:pt-10">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, hsl(var(--primary)/0.35), transparent 50%), radial-gradient(circle at 80% 80%, hsl(var(--destructive)/0.35), transparent 50%)" }} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(hsl(0 0% 100% / 0.04) 1px, transparent 1px), linear-gradient(90deg, hsl(0 0% 100% / 0.04) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />

            <div className="relative mx-auto flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24" aria-hidden="true">
              <span className="absolute inset-0 rounded-3xl bg-white/5 backdrop-blur-sm" />
              <span className="absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/15" />
              <span className="absolute -inset-3 rounded-[2rem] border border-destructive/40 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
              {trialActive ? (
                <Clock className="relative h-9 w-9 text-white drop-shadow sm:h-11 sm:w-11" strokeWidth={2.2} />
              ) : (
                <Lock className="relative h-9 w-9 text-white drop-shadow sm:h-11 sm:w-11" strokeWidth={2.2} />
              )}
            </div>

            <div className="relative mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/90 backdrop-blur sm:mt-5">
              {trialActive ? (
                <><Sparkles className="h-3 w-3" aria-hidden="true" /> Free Trial</>
              ) : (
                <><ShieldAlert className="h-3 w-3" aria-hidden="true" /> Account Locked</>
              )}
            </div>
          </div>

          {/* Curved divider */}
          <svg aria-hidden="true" className="-mt-8 block h-8 w-full text-card" viewBox="0 0 100 20" preserveAspectRatio="none">
            <path d="M0,20 Q50,0 100,20 L100,20 L0,20 Z" fill="currentColor" />
          </svg>

          {/* Body */}
          <div className="px-4 pb-6 pt-1 text-center sm:px-6 sm:pb-7">
            <h2 id="wallet-gate-title" className="text-lg font-extrabold tracking-tight sm:text-2xl">
              {trialActive ? "ফ্রি ট্রায়াল সময় চলছে" : "অ্যাকাউন্ট সাময়িকভাবে লক"}
            </h2>
            <p id="wallet-gate-desc" className="mx-auto mt-2 max-w-sm text-[12px] leading-relaxed text-muted-foreground sm:text-[13px]">
              {trialActive
                ? `আপনার ফ্রি ট্রায়ালের আর ${trialDaysLeft} দিন বাকি। ট্রায়াল শেষে দৈনিক ৳২ কেটে নেওয়া হবে।`
                : "আপনার ওয়ালেট ব্যালেন্স শেষ। একটি ছোট্ট রিচার্জেই সব ফিচার আবার সাথে সাথে চালু হয়ে যাবে।"}
            </p>

            {/* Balance card */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-gradient-to-br from-muted/50 to-background px-3 py-3 sm:mt-5 sm:px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive" aria-hidden="true">
                  <WalletIcon className="h-4 w-4" />
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">বর্তমান ব্যালেন্স</div>
                  <div className="truncate text-base font-extrabold leading-tight text-destructive sm:text-lg" aria-label={`বর্তমান ব্যালেন্স ${bal} টাকা`}>৳ {bal}</div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-destructive/10 px-2.5 py-1 text-[10px] font-bold text-destructive">কম</span>
            </div>

            {/* Actions */}
            <Link
              to="/recharge"
              aria-label="রিচার্জ পেজে যান এবং অ্যাকাউন্ট আনলক করুন"
              className="group mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-primary/80 px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:shadow-xl hover:shadow-primary/40 active:scale-[0.98] sm:px-6 sm:py-3.5"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" /> এখনই রিচার্জ করুন
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => refresh()}
              aria-label="ওয়ালেট ব্যালেন্স আবার যাচাই করুন"
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 py-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> আবার যাচাই করুন
            </button>

            {/* Support CTA */}
            <div className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-3 text-left">
              <div className="flex items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
                  <LifeBuoy className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-bold">সাহায্য প্রয়োজন?</div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    রিচার্জ বা অ্যাকাউন্ট সংক্রান্ত সমস্যায় সাপোর্ট টিমের সাথে যোগাযোগ করুন।
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link
                      to="/support"
                      aria-label="সাপোর্ট পেজে যান এবং সাহায্য নিন"
                      className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <LifeBuoy className="h-3 w-3" aria-hidden="true" /> সাপোর্ট
                    </Link>
                    <Link
                      to="/ticket"
                      aria-label="নতুন সাপোর্ট টিকিট খুলুন"
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      টিকিট খুলুন
                    </Link>
                    <Link
                      to="/contact"
                      aria-label="যোগাযোগ পেজে যান"
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      যোগাযোগ
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground sm:mt-4">
              রিচার্জ অনুমোদনের সাথে সাথেই সব ফিচার স্বয়ংক্রিয়ভাবে আনলক হবে।
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
