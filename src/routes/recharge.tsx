import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Upload,
  History, CheckCircle2, XCircle, Clock, Gift,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useWallet } from "@/hooks/use-wallet";
import {
  createRechargeRequest, listMyRecharges, listMyTransactions,
  type RechargeRequest, type WalletTx, MIN_RECHARGE,
} from "@/lib/wallet";

export const Route = createFileRoute("/recharge")({
  head: () => ({ meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা ব্যবস্থাপনা" }] }),
  component: RechargePage,
});

const PAY_METHODS = ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];

// Per-method transaction-id rules (uppercase alphanumeric)
const REF_RULES: Record<string, { min: number; max: number; pattern: RegExp; hint: string }> = {
  bKash:  { min: 10, max: 10, pattern: /^[A-Z0-9]{10}$/,    hint: "১০ অক্ষরের bKash TrxID (যেমন: 9A1B2C3D4E)" },
  Nagad:  { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের Nagad TrxID" },
  Rocket: { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের Rocket TrxID" },
  Upay:   { min: 8,  max: 14, pattern: /^[A-Z0-9]{8,14}$/,  hint: "৮–১৪ অক্ষরের Upay TrxID" },
  "ব্যাংক": { min: 4, max: 30, pattern: /^[A-Z0-9\-\/]{4,30}$/, hint: "৪–৩০ অক্ষরের ব্যাংক রেফারেন্স (A-Z, 0-9, -, /)" },
};

function RechargePage() {
  const { user } = useAuth();
  const { wallet, balance, loading: wLoading, isAdmin, refresh } = useWallet();

  const [amount, setAmount] = useState<string>("100");
  const [method, setMethod] = useState("bKash");
  const [reference, setReference] = useState("");
  
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState<RechargeRequest[]>([]);
  const [txs, setTxs] = useState<WalletTx[]>([]);

  useEffect(() => {
    if (!user) return;
    listMyRecharges(user.id).then(setHistory as any);
    listMyTransactions(user.id, 50).then(setTxs as any);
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
    const rule = REF_RULES[method] ?? REF_RULES.bKash;
    const refSchema = z.string()
      .trim()
      .toUpperCase()
      .min(rule.min, { message: `রেফারেন্স কমপক্ষে ${rule.min} অক্ষরের হতে হবে` })
      .max(rule.max, { message: `রেফারেন্স সর্বোচ্চ ${rule.max} অক্ষর হতে পারে` })
      .regex(rule.pattern, { message: `অবৈধ ফরম্যাট — ${rule.hint}` });
    const parsed = refSchema.safeParse(reference);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "অবৈধ ট্রানজেকশন আইডি");
      return;
    }
    setSubmitting(true);
    try {
      await createRechargeRequest({
        user_id: user.id,
        amount: amt,
        method,
        reference: parsed.data,
        screenshot_url: null,
      });
      toast.success("রিচার্জ আবেদন জমা হয়েছে — সুপার এডমিন রিভিউ করবেন");
      setReference("");
      const updated = await listMyRecharges(user.id);
      setHistory(updated as any);
    } catch (err: any) {
      toast.error(err?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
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

      {/* Recharge form */}
      <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Upload className="h-4 w-4 text-primary" /> নতুন রিচার্জ আবেদন
        </h2>
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
          <strong>পেমেন্ট নাম্বার:</strong> 01XXXXXXXXX (Personal/Send Money) <br />
          পেমেন্ট পাঠানোর পরে ট্রানজেকশন আইডি দিয়ে আবেদন জমা দিন।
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
            required
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
            minLength={REF_RULES[method]?.min ?? 8}
            maxLength={REF_RULES[method]?.max ?? 20}
            placeholder={REF_RULES[method]?.hint ?? "ট্রানজেকশন আইডি"}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-mono uppercase tracking-wider"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{REF_RULES[method]?.hint}</p>
        </div>

        <button
          type="submit" disabled={submitting}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          আবেদন জমা দিন
        </button>
      </form>

      {/* Referral promo card linking to dedicated page */}
      <Link
        to="/referral"
        className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 to-transparent p-4 shadow-card transition hover:border-emerald-500/50 hover:shadow-glow"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold">রেফারেল প্রোগ্রাম</div>
            <div className="text-[11px] text-muted-foreground">বন্ধুদের আমন্ত্রণ জানিয়ে ১০% বোনাস পান →</div>
          </div>
        </div>
        <span className="text-emerald-500">→</span>
      </Link>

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
