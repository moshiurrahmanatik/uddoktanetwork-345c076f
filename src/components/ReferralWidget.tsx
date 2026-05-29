import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Gift, Users, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getMyReferralStats } from "@/lib/wallet";
import { useFormatNum } from "@/lib/numerals";

export function ReferralWidget() {
  const { user } = useAuth();
  const fmt = useFormatNum();
  const [stats, setStats] = useState<{ count: number; earned: number; code: string | null }>({
    count: 0,
    earned: 0,
    code: null,
  });

  useEffect(() => {
    if (!user) return;
    getMyReferralStats(user.id)
      .then((s: any) => {
        const refs = s.referrals ?? [];
        const earned = refs
          .filter((r: any) => r.status === "paid")
          .reduce((sum: number, r: any) => sum + Number(r.bonus_amount ?? 0), 0);
        setStats({ count: refs.length, earned, code: s.code ?? null });
      })
      .catch(() => { /* ignore */ });
  }, [user]);

  return (
    <Link
      to="/referral"
      className="group relative block overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent p-4 shadow-card transition-all hover:border-emerald-500/50 hover:shadow-glow"
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-emerald-500/10 blur-2xl transition-all group-hover:bg-emerald-500/20" />
      <div className="relative flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500">
          <Gift className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold">রেফারেল প্রোগ্রাম</h3>
            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600">১০%</span>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">বন্ধুদের আনুন, প্রতি রিচার্জে বোনাস পান</p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-emerald-500 transition-transform group-hover:translate-x-0.5" />
      </div>
      <div className="relative mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-background/60 p-2">
          <div className="flex items-center justify-center gap-1 text-emerald-500"><Users className="h-3 w-3" /></div>
          <div className="mt-0.5 text-base font-bold">{fmt(stats.count)}</div>
          <div className="text-[9px] text-muted-foreground">রেফারেল</div>
        </div>
        <div className="rounded-lg bg-background/60 p-2">
          <div className="text-[10px] text-emerald-600">৳</div>
          <div className="text-base font-bold">{fmt(stats.earned.toFixed(0))}</div>
          <div className="text-[9px] text-muted-foreground">আয়</div>
        </div>
        <div className="rounded-lg bg-background/60 p-2">
          <div className="text-[10px] text-muted-foreground">কোড</div>
          <div className="truncate text-sm font-bold text-emerald-500">{stats.code ?? "—"}</div>
          <div className="text-[9px] text-muted-foreground">শেয়ার করুন</div>
        </div>
      </div>
    </Link>
  );
}
