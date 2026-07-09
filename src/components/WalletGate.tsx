import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Wallet as WalletIcon, Lock, ArrowRight, RefreshCw, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useWallet } from "@/hooks/use-wallet";

const EXEMPT = ["/auth", "/reset-password", "/recharge", "/profile", "/help", "/about-developer", "/m", "/support", "/contact", "/ticket"];

export function WalletGate({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { loading, isAdmin, insufficient, balance, refresh } = useWallet();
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
    return (
      <div className="mx-auto max-w-md animate-fade-in">
        <div className="relative overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-2xl">
          {/* Top hero band */}
          <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-6 pb-14 pt-10 text-center">
            <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, hsl(var(--primary)/0.35), transparent 50%), radial-gradient(circle at 80% 80%, hsl(var(--destructive)/0.35), transparent 50%)" }} />
            <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(hsl(0 0% 100% / 0.04) 1px, transparent 1px), linear-gradient(90deg, hsl(0 0% 100% / 0.04) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />

            <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
              <span className="absolute inset-0 rounded-3xl bg-white/5 backdrop-blur-sm" />
              <span className="absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/15" />
              <span className="absolute -inset-3 rounded-[2rem] border border-destructive/40 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
              <Lock className="relative h-11 w-11 text-white drop-shadow" strokeWidth={2.2} />
            </div>

            <div className="relative mt-5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/90 backdrop-blur">
              <ShieldAlert className="h-3 w-3" /> Account Locked
            </div>
          </div>

          {/* Curved divider */}
          <svg className="-mt-8 block h-8 w-full text-card" viewBox="0 0 100 20" preserveAspectRatio="none">
            <path d="M0,20 Q50,0 100,20 L100,20 L0,20 Z" fill="currentColor" />
          </svg>

          {/* Body */}
          <div className="px-6 pb-7 pt-1 text-center">
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">অ্যাকাউন্ট সাময়িকভাবে লক</h2>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
              আপনার ওয়ালেট ব্যালেন্স শেষ। একটি ছোট্ট রিচার্জেই সব ফিচার আবার সাথে সাথে চালু হয়ে যাবে।
            </p>

            {/* Balance card */}
            <div className="mt-5 flex items-center justify-between rounded-2xl border border-border bg-gradient-to-br from-muted/50 to-background px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                  <WalletIcon className="h-4.5 w-4.5" />
                </div>
                <div className="text-left">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">বর্তমান ব্যালেন্স</div>
                  <div className="text-lg font-extrabold leading-tight text-destructive">৳ {bal}</div>
                </div>
              </div>
              <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-[10px] font-bold text-destructive">কম</span>
            </div>

            {/* Actions */}
            <Link
              to="/recharge"
              className="group mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-primary/80 px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:shadow-xl hover:shadow-primary/40 active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4" /> এখনই রিচার্জ করুন
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <button
              onClick={() => refresh()}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 py-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
            >
              <RefreshCw className="h-3.5 w-3.5" /> আবার যাচাই করুন
            </button>

            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
              রিচার্জ অনুমোদনের সাথে সাথেই সব ফিচার স্বয়ংক্রিয়ভাবে আনলক হবে।
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
