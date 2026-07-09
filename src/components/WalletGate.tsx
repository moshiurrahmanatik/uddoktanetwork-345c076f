import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Wallet as WalletIcon, Lock, ArrowRight, RefreshCw, Zap, ShieldCheck, Clock } from "lucide-react";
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
      <div className="mx-auto flex min-h-[80vh] max-w-lg items-center justify-center px-4 animate-fade-in">
        <div className="relative w-full">
          {/* Ambient glow */}
          <div className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-gradient-to-tr from-primary/20 via-transparent to-destructive/20 blur-3xl" />

          <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/90 shadow-2xl backdrop-blur-xl">
            {/* Ticket-style notches */}
            <span className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-background border border-border/60" />
            <span className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-background border border-border/60" />

            {/* Header */}
            <div className="flex items-center gap-3 px-6 pt-6">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <Lock className="h-5 w-5" strokeWidth={2.4} />
                <span className="absolute -right-1 -top-1 flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive/60" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" />
                </span>
              </div>
              <div className="flex-1">
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-destructive">Locked</div>
                <div className="text-base font-extrabold leading-tight">অ্যাক্সেস সাময়িক বন্ধ</div>
              </div>
              <span className="rounded-full border border-border bg-muted/50 px-2 py-1 text-[10px] font-semibold text-muted-foreground">#WALLET</span>
            </div>

            {/* Balance readout */}
            <div className="mx-6 mt-5 rounded-2xl bg-gradient-to-br from-muted/60 via-background to-muted/30 p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">বর্তমান ব্যালেন্স</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-destructive">
                  <Clock className="h-3 w-3" /> এখনই অ্যাকশন দরকার
                </span>
              </div>
              <div className="mt-2 flex items-end gap-2">
                <span className="text-4xl font-black tracking-tight text-destructive">৳{bal}</span>
                <span className="mb-1 text-xs text-muted-foreground">/ নূন্যতম ৳২</span>
              </div>
              {/* Progress track */}
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full w-[6%] rounded-full bg-gradient-to-r from-destructive to-destructive/60" />
              </div>
            </div>

            {/* Dashed separator */}
            <div className="mx-6 my-5 border-t border-dashed border-border" />

            {/* Perks */}
            <div className="grid grid-cols-3 gap-2 px-6">
              {[
                { i: Zap, t: "তাৎক্ষণিক" },
                { i: ShieldCheck, t: "নিরাপদ" },
                { i: WalletIcon, t: "সহজ পেমেন্ট" },
              ].map(({ i: Icon, t }) => (
                <div key={t} className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-muted/30 py-2.5">
                  <Icon className="h-4 w-4 text-primary" />
                  <span className="text-[10px] font-semibold text-muted-foreground">{t}</span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="px-6 pb-6 pt-5">
              <Link
                to="/recharge"
                className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:shadow-xl active:scale-[0.98]"
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                <Zap className="h-4 w-4" /> এখনই রিচার্জ করুন
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <button
                onClick={() => refresh()}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" /> ব্যালেন্স আবার যাচাই করুন
              </button>
              <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
                অনুমোদন হলে সাথে সাথেই সব ফিচার আনলক হয়ে যাবে।
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
