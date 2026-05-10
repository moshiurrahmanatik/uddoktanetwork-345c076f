import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Upload, Copy, Check,
  Share2, Gift, History, AlertCircle, CheckCircle2, XCircle, Clock,
} from "lucide-react";
import { toast } from "sonner";
import { digitsOnly } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useWallet } from "@/hooks/use-wallet";
import {
  createRechargeRequest, listMyRecharges, listMyTransactions,
  uploadRechargeScreenshot, getMyReferralStats,
  type RechargeRequest, type WalletTx, MIN_RECHARGE,
} from "@/lib/wallet";

export const Route = createFileRoute("/recharge")({
  head: () => ({ meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা ব্যবস্থাপনা" }] }),
  component: RechargePage,
});

const PAY_METHODS = ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];

function RechargePage() {
  const { user } = useAuth();
  const { wallet, balance, loading: wLoading, isAdmin, refresh } = useWallet();

  const [amount, setAmount] = useState<string>("100");
  const [method, setMethod] = useState("bKash");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState<RechargeRequest[]>([]);
  const [txs, setTxs] = useState<WalletTx[]>([]);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [refCount, setRefCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    listMyRecharges(user.id).then(setHistory as any);
    listMyTransactions(user.id, 50).then(setTxs as any);
    getMyReferralStats(user.id).then((s) => {
      setRefCode(s.code);
      setRefCount(s.referrals.length);
    });
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < MIN_RECHARGE) {
      toast.error(`কমপক্ষে ${MIN_RECHARGE} টাকা রিচার্জ করতে হবে`);
      return;
    }
    if (!reference.trim()) {
      toast.error("ট্রানজেকশন আইডি / রেফারেন্স দিন");
      return;
    }
    setSubmitting(true);
    try {
      let screenshot_url: string | null = null;
      if (file) screenshot_url = await uploadRechargeScreenshot(user.id, file);
      await createRechargeRequest({
        user_id: user.id,
        amount: amt,
        method,
        reference: reference.trim(),
        screenshot_url,
      });
      toast.success("রিচার্জ আবেদন জমা হয়েছে — সুপার এডমিন রিভিউ করবেন");
      setReference(""); setFile(null);
      const updated = await listMyRecharges(user.id);
      setHistory(updated as any);
    } catch (err: any) {
      toast.error(err?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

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

  const share = async () => {
    if (!referralLink) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "উদ্যোক্তা ব্যবস্থাপনা",
          text: "এই রেফারেল লিংক দিয়ে অ্যাকাউন্ট খুলুন:",
          url: referralLink,
        });
      } catch { /* cancelled */ }
    } else {
      copyLink();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>
      </div>

      {/* Balance */}
      <div className="rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6 shadow-card">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/20 text-primary">
            <WalletIcon className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">বর্তমান ব্যালেন্স</div>
            <div className="text-3xl font-bold">
              {wLoading ? "—" : isAdmin ? "∞" : `৳ ${(balance as number).toFixed(2)}`}
            </div>
          </div>
        </div>
        {!isAdmin && (
          <p className="mt-3 text-xs text-muted-foreground">
            • প্রতিদিন অটোমেটিক ২ টাকা কাটে। ব্যালেন্স ০ হলে অ্যাপ ব্যবহার করা যাবে না।
            {wallet?.last_charged_on && <> সর্বশেষ চার্জ: {wallet.last_charged_on}</>}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Recharge form */}
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Upload className="h-4 w-4 text-primary" /> নতুন রিচার্জ আবেদন
          </h2>
          <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
            <strong>পেমেন্ট নাম্বার:</strong> 01XXXXXXXXX (Personal/Send Money) <br />
            পেমেন্ট পাঠানোর পরে ট্রানজেকশন আইডি ও স্ক্রিনশট দিন।
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">পরিমাণ (৳)</label>
            <input
              type="number" min={MIN_RECHARGE} required
              value={amount} onChange={(e) => setAmount(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">কমপক্ষে ৳{MIN_RECHARGE} (≈{MIN_RECHARGE/2} দিন)</p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">মাধ্যম</label>
            <select
              value={method} onChange={(e) => setMethod(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            >
              {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">ট্রানজেকশন আইডি / রেফারেন্স</label>
            <input
              required value={reference} onChange={(e) => setReference(digitsOnly(e.target.value))}
              inputMode="numeric" pattern="[0-9]*"
              placeholder="যেমন: 912345678 (শুধু সংখ্যা)"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">স্ক্রিনশট (ঐচ্ছিক)</label>
            <input
              type="file" accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground"
            />
          </div>

          <button
            type="submit" disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            আবেদন জমা দিন
          </button>
        </form>

        {/* Referral */}
        <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-transparent p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Gift className="h-4 w-4 text-emerald-500" /> রেফারেল প্রোগ্রাম
          </h2>
          <p className="text-xs text-muted-foreground">
            আপনার লিংক দিয়ে কেউ অ্যাকাউন্ট খুলে প্রথমবার রিচার্জ করলে — তার রিচার্জের <strong>১০%</strong> আপনার ওয়ালেটে যোগ হবে।
          </p>

          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-[11px] text-muted-foreground">আপনার রেফারেল কোড</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="text-lg font-bold tracking-wider text-emerald-500">{refCode ?? "—"}</code>
              <button
                onClick={copyLink}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs hover:bg-muted"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                {copied ? "কপি হয়েছে" : "লিংক কপি"}
              </button>
            </div>
            {referralLink && (
              <div className="mt-2 break-all rounded-md bg-muted/40 p-2 text-[10px] text-muted-foreground">
                {referralLink}
              </div>
            )}
          </div>

          <button
            onClick={share}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-semibold text-white shadow-card hover:opacity-90"
          >
            <Share2 className="h-4 w-4" /> বন্ধুদের সাথে শেয়ার
          </button>

          <div className="rounded-lg bg-muted/40 p-3 text-xs">
            <span className="text-muted-foreground">আপনার রেফারেলে যোগদান:</span>{" "}
            <strong className="text-emerald-500">{refCount} জন</strong>
          </div>
        </div>
      </div>

      {/* Recharge history */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <History className="h-4 w-4" /> রিচার্জ আবেদনের ইতিহাস
        </h2>
        {history.length === 0 ? (
          <p className="text-xs text-muted-foreground">কোনো আবেদন নেই।</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-lg border border-border bg-background p-3 text-xs">
                <div>
                  <div className="font-semibold">৳ {h.amount} • {h.method}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(h.created_at).toLocaleString("bn-BD")} • Ref: {h.reference}
                  </div>
                  {h.admin_notes && <div className="mt-0.5 text-[10px] text-destructive">{h.admin_notes}</div>}
                </div>
                <StatusBadge status={h.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transaction history */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <History className="h-4 w-4" /> ব্যালেন্স লেনদেন
        </h2>
        {txs.length === 0 ? (
          <p className="text-xs text-muted-foreground">কোনো লেনদেন নেই।</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">তারিখ</th>
                  <th className="px-2 py-1.5">ধরন</th>
                  <th className="px-2 py-1.5 text-right">পরিমাণ</th>
                  <th className="px-2 py-1.5 text-right">ব্যালেন্স</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td className="px-2 py-1.5 text-muted-foreground">{new Date(t.created_at).toLocaleString("bn-BD")}</td>
                    <td className="px-2 py-1.5">{TX_LABEL[t.kind] ?? t.kind}</td>
                    <td className={`px-2 py-1.5 text-right font-semibold ${t.amount >= 0 ? "text-emerald-500" : "text-destructive"}`}>
                      {t.amount >= 0 ? "+" : ""}{t.amount}
                    </td>
                    <td className="px-2 py-1.5 text-right">{t.balance_after ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const TX_LABEL: Record<string, string> = {
  recharge: "রিচার্জ",
  daily_fee: "দৈনিক ফি",
  referral_bonus: "রেফারেল বোনাস",
  admin_adjust: "এডমিন সমন্বয়",
};

function StatusBadge({ status }: { status: RechargeRequest["status"] }) {
  if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-500"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>;
  if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-1 text-[10px] font-semibold text-destructive"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-[10px] font-semibold text-warning"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
}
