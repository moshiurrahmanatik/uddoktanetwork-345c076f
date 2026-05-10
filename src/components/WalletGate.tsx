import { Link, useRouterState } from "@tanstack/react-router";
import { Wallet as WalletIcon, AlertCircle } from "lucide-react";
import { useWallet } from "@/hooks/use-wallet";

const EXEMPT = ["/auth", "/reset-password", "/recharge", "/profile", "/help", "/about-developer", "/m"];

export function WalletGate({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { loading, isAdmin, insufficient } = useWallet();

  if (loading || isAdmin) return <>{children}</>;
  if (EXEMPT.some((p) => path.startsWith(p))) return <>{children}</>;

  if (insufficient) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-center shadow-card">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/20 text-destructive">
          <AlertCircle className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-bold">ব্যালেন্স নেই</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          অ্যাপটি প্রতিদিন ২ টাকা চার্জ করে। ব্যবহার চালিয়ে যেতে রিচার্জ করুন।
        </p>
        <Link
          to="/recharge"
          className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90"
        >
          <WalletIcon className="h-4 w-4" /> এখনই রিচার্জ করুন
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
