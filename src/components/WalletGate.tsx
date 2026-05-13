import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Wallet as WalletIcon, AlertTriangle, Lock, ArrowRight, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useWallet } from "@/hooks/use-wallet";

const EXEMPT = ["/auth", "/reset-password", "/recharge", "/profile", "/help", "/about-developer", "/m", "/support", "/contact", "/ticket"];

export function WalletGate({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { loading, isAdmin, insufficient, balance, refresh } = useWallet();
  const toastedFor = useRef<string>("");

  // Show a toast every time the user navigates to a blocked feature, so the
  // reason the page didn't open is unmistakable.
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
    return (
      <div className="mx-auto max-w-xl">
        <div className="relative overflow-hidden rounded-3xl border-2 border-destructive/40 bg-gradient-to-br from-destructive/10 via-background to-background p-6 shadow-card sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-destructive/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-destructive/10 blur-3xl" />

          <div className="relative flex flex-col items-center text-center">
            <div className="relative mb-4">
              <div className="absolute inset-0 animate-ping rounded-full bg-destructive/30" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-lg">
                <Lock className="h-10 w-10" strokeWidth={2.5} />
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-destructive">
              <AlertTriangle className="h-3.5 w-3.5" /> ফিচার লক
            </span>

            <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">এই ফিচারটি ব্যবহার করতে পারছেন না</h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              আপনার ওয়ালেট ব্যালেন্স শেষ হয়ে গেছে — তাই এই পেজটি লোড হচ্ছে না।
              <br className="hidden sm:block" />
              রিচার্জ করার পর সাথে সাথেই সব ফিচার আবার চালু হবে।
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 shadow-sm">
              <WalletIcon className="h-5 w-5 text-destructive" />
              <span className="text-xs text-muted-foreground">বর্তমান ব্যালেন্স:</span>
              <span className="text-lg font-extrabold text-destructive">৳ {(balance as number)?.toFixed(2) ?? "0.00"}</span>
            </div>

            <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
              <Link
                to="/recharge"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-card hover:opacity-90"
              >
                <WalletIcon className="h-4 w-4" /> এখনই রিচার্জ করুন <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                onClick={() => refresh()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold hover:bg-muted"
              >
                <RefreshCw className="h-4 w-4" /> আবার যাচাই করুন
              </button>
            </div>

            <p className="mt-4 text-[11px] text-muted-foreground">
              রিচার্জ অনুমোদনের পর পেজ রিফ্রেশ করুন — সব আগের মত কাজ করবে।
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
