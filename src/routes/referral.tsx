import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft, Copy, Check, Share2, Gift, Users, Loader2, Wallet as WalletIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { getMyReferralStats } from "@/lib/wallet";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/referral")({
  head: () => ({ meta: [{ title: "রেফারেল প্রোগ্রাম — উদ্যোক্তা নেটওয়ার্ক" }] }),
  component: ReferralPage,
});

type Referral = {
  id: string;
  referee_id: string;
  status: string;
  bonus_amount: number | null;
  created_at: string;
  paid_at: string | null;
};

function ReferralPage() {
  const { user } = useAuth();
  const [refCode, setRefCode] = useState<string | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getMyReferralStats(user.id)
      .then((s: any) => {
        setRefCode(s.code);
        setReferrals(s.referrals ?? []);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const referralLink = refCode
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/auth?ref=${refCode}`
    : "";

  const copyLink = async () => {
    if (!referralLink) return;
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    toast.success("লিংক কপি হয়েছে");
    setTimeout(() => setCopied(false), 2000);
  };

  const copyCode = async () => {
    if (!refCode) return;
    await navigator.clipboard.writeText(refCode);
    toast.success("কোড কপি হয়েছে");
  };

  const share = async () => {
    if (!referralLink) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "উদ্যোক্তা নেটওয়ার্ক",
          text: "এই রেফারেল লিংক দিয়ে অ্যাকাউন্ট খুলুন:",
          url: referralLink,
        });
      } catch { /* cancelled */ }
    } else {
      copyLink();
    }
  };

  const totalBonus = referrals
    .filter((r) => r.status === "paid")
    .reduce((s, r) => s + Number(r.bonus_amount ?? 0), 0);
  const paidCount = referrals.filter((r) => r.status === "paid").length;
  const pendingCount = referrals.filter((r) => r.status !== "paid").length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/workspace" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>
        <Link to="/recharge" className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted">
          <WalletIcon className="h-3.5 w-3.5" /> রিচার্জ
        </Link>
      </div>

      {/* Hero */}
      <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent p-6 shadow-card">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-500">
            <Gift className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">রেফারেল প্রোগ্রাম</h1>
            <p className="text-xs text-muted-foreground">
              বন্ধুদের আমন্ত্রণ জানিয়ে প্রতি রিচার্জে <strong className="text-emerald-500">১০% বোনাস</strong> পান
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="মোট রেফারেল" value={referrals.length} icon={<Users className="h-4 w-4" />} color="text-primary" />
        <StatCard label="বোনাস পেয়েছে" value={paidCount} icon={<Check className="h-4 w-4" />} color="text-emerald-500" />
        <StatCard label="মোট আয়" value={`৳${totalBonus.toFixed(0)}`} icon={<Gift className="h-4 w-4" />} color="text-amber-500" />
      </div>

      {/* Code & Share */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="text-sm font-bold">আপনার রেফারেল কোড</h2>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-center">
            <code className="text-2xl font-bold tracking-wider text-emerald-500">{refCode ?? "—"}</code>
          </div>
          <button
            onClick={copyCode}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
          >
            <Copy className="h-3.5 w-3.5" /> কোড কপি
          </button>
        </div>

        {referralLink && (
          <div className="space-y-2">
            <label className="text-[11px] text-muted-foreground">শেয়ার লিংক</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1 break-all rounded-lg border border-border bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
                {referralLink}
              </div>
              <button
                onClick={copyLink}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "কপি হয়েছে" : "লিংক কপি"}
              </button>
            </div>
          </div>
        )}

        <button
          onClick={share}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-semibold text-white shadow-card hover:opacity-90"
        >
          <Share2 className="h-4 w-4" /> বন্ধুদের সাথে শেয়ার করুন
        </button>
      </div>

      {/* How it works */}
      <div className="rounded-2xl border border-border bg-card p-5 text-xs shadow-card">
        <h2 className="mb-3 text-sm font-bold">কিভাবে কাজ করে?</h2>
        <ol className="space-y-2 pl-4 text-muted-foreground [counter-reset:s] list-decimal">
          <li>আপনার রেফারেল কোড / লিংক বন্ধুদের সাথে শেয়ার করুন</li>
          <li>তারা আপনার লিংক দিয়ে অ্যাকাউন্ট খুলবেন</li>
          <li>প্রথমবার রিচার্জ অনুমোদনের সাথে সাথে — তার রিচার্জের <strong className="text-emerald-500">১০%</strong> আপনার ওয়ালেটে যোগ হবে</li>
          <li>একই বন্ধুর জন্য বোনাস একবারই পাওয়া যাবে (প্রথম রিচার্জ)</li>
        </ol>
      </div>

      {/* Referral list */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Users className="h-4 w-4" /> আপনার রেফারেল ({referrals.length})
          </h2>
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
              {pendingCount} টি অপেক্ষমাণ
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : referrals.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            এখনো কেউ আপনার লিংক দিয়ে যোগ দেননি। শেয়ার করুন!
          </div>
        ) : (
          <div className="space-y-2">
            {referrals.map((r, i) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border border-border bg-background p-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {i + 1}
                  </div>
                  <div>
                    <div className="font-semibold">রেফারেল #{i + 1}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {formatBnDateTime(r.created_at)}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  {r.status === "paid" ? (
                    <>
                      <div className="font-bold text-emerald-500">+৳{Number(r.bonus_amount ?? 0).toFixed(0)}</div>
                      <div className="text-[10px] text-emerald-600">বোনাস পেয়েছেন</div>
                    </>
                  ) : (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
                      প্রথম রিচার্জ অপেক্ষমাণ
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3 text-center shadow-card sm:p-4">
      <div className={`mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-muted ${color}`}>
        {icon}
      </div>
      <div className="text-lg font-bold sm:text-xl">{value}</div>
      <div className="text-[10px] text-muted-foreground sm:text-xs">{label}</div>
    </div>
  );
}
