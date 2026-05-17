import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Upload, Copy, Check,
  History, CheckCircle2, XCircle, Clock, Gift, Smartphone, Zap, ShieldCheck,
  Sparkles, Info, TrendingUp, TrendingDown, CalendarDays, Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useWallet } from "@/hooks/use-wallet";
import { usePaymentConfig } from "@/lib/use-payment-config";
import {
  createRechargeRequest, listMyRecharges, listMyTransactions,
  type RechargeRequest, type WalletTx, MIN_RECHARGE,
} from "@/lib/wallet";

export const Route = createFileRoute("/recharge")({
  head: () => ({ meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা ব্যবস্থাপনা" }] }),
  component: RechargePage,
});

const REF_RULES: Record<string, { min: number; max: number; pattern: RegExp; hint: string }> = {
  bKash:  { min: 10, max: 10, pattern: /^[A-Z0-9]{10}$/,    hint: "১০ অক্ষরের bKash TrxID (যেমন: 9A1B2C3D4E)" },
  Nagad:  { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের Nagad TrxID" },
  Rocket: { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের Rocket TrxID" },
  Upay:   { min: 8,  max: 14, pattern: /^[A-Z0-9]{8,14}$/,  hint: "৮–১৪ অক্ষরের Upay TrxID" },
  "ব্যাংক": { min: 4, max: 30, pattern: /^[A-Z0-9\-\/]{4,30}$/, hint: "৪–৩০ অক্ষরের ব্যাংক রেফারেন্স (A-Z, 0-9, -, /)" },
};

const QUICK_AMOUNTS = [60, 100, 200, 500, 1000, 2000];

const METHOD_LOGOS: Record<string, { color: string; label: string }> = {
  bKash:  { color: "bg-pink-500", label: "bK" },
  Nagad:  { color: "bg-orange-500", label: "N" },
  Rocket: { color: "bg-purple-500", label: "R" },
  Upay:   { color: "bg-cyan-500", label: "U" },
  "ব্যাংক": { color: "bg-slate-600", label: "৳" },
};

function RechargePage() {
  const { user } = useAuth();
  const { wallet, balance, loading: wLoading, isAdmin } = useWallet();
  const payment = usePaymentConfig();

  const [amount, setAmount] = useState<string>("100");
  const [method, setMethod] = useState("bKash");
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<RechargeRequest[]>([]);
  const [txs, setTxs] = useState<WalletTx[]>([]);
  const [tab, setTab] = useState<"recharge" | "tx">("recharge");

  const methods = payment?.methods?.length ? payment.methods : ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];
  const payNumber = payment?.payment_number || "01336633277";
  const mode = payment?.mode ?? "manual";

  useEffect(() => {
    if (!user) return;
    listMyRecharges(user.id).then(setHistory as any);
    listMyTransactions(user.id, 50).then(setTxs as any);
  }, [user]);

  useEffect(() => {
    if (!methods.includes(method)) setMethod(methods[0]);
  }, [methods, method]);

  const stats = useMemo(() => {
    const approved = history.filter((h) => h.status === "approved");
    const pending = history.filter((h) => h.status === "pending");
    const totalRecharged = approved.reduce((s, h) => s + Number(h.amount || 0), 0);
    const totalSpent = txs.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(Number(t.amount || 0)), 0);
    const days = Math.max(0, Math.floor((Number(balance) || 0) / 2));
    return { totalRecharged, totalSpent, pendingCount: pending.length, days };
  }, [history, txs, balance]);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(payNumber);
      setCopied(true);
      toast.success("নাম্বার কপি হয়েছে");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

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
    const refSchema = z.string().trim().toUpperCase()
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
    <div className="mx-auto w-full max-w-4xl space-y-4 px-1 sm:space-y-6 sm:px-0">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>
        <Link to="/referral" className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400">
          <Gift className="h-3 w-3" /> বোনাস পান
        </Link>
      </div>

      {/* Hero balance card */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary via-primary/90 to-primary/70 p-4 text-primary-foreground shadow-glow sm:rounded-3xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur sm:text-[11px]">
              <WalletIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> ওয়ালেট ব্যালেন্স
            </span>
            <div className="mt-2 text-4xl font-extrabold tracking-tight sm:mt-3 sm:text-6xl">
              {wLoading ? "—" : isAdmin ? "∞" : `৳${(balance as number).toFixed(2)}`}
            </div>
            {!isAdmin && (
              <p className="mt-1.5 text-[11px] opacity-90 sm:mt-2 sm:text-sm">
                দৈনিক ২ টাকা চার্জ • ব্যালেন্স ০ হলে অ্যাপ লক
                {wallet?.last_charged_on && <> • সর্বশেষ: {wallet.last_charged_on}</>}
              </p>
            )}
          </div>
          {!isAdmin && (
            <div className="shrink-0 self-start sm:self-auto">
              <div className="flex items-center gap-3 rounded-xl border border-white/30 bg-white/10 px-3 py-2 backdrop-blur sm:flex-col sm:gap-0 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-center">
                <CalendarDays className="h-5 w-5 opacity-80 sm:hidden" />
                <div className="hidden text-[10px] font-semibold uppercase tracking-wider opacity-80 sm:block">আনুমানিক চলবে</div>
                <div className="flex items-baseline gap-1 sm:block">
                  <span className="text-xl font-bold sm:text-2xl">{stats.days}</span>
                  <span className="text-[10px] opacity-80 sm:block">দিন{" "}<span className="sm:hidden">বাকি</span></span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick stats — responsive grid */}
      {!isAdmin && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <StatTile
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            label="মোট রিচার্জ"
            value={`৳${stats.totalRecharged.toFixed(0)}`}
            tone="emerald"
          />
          <StatTile
            icon={<TrendingDown className="h-3.5 w-3.5" />}
            label="মোট ব্যয়"
            value={`৳${stats.totalSpent.toFixed(0)}`}
            tone="amber"
          />
          <StatTile
            icon={<Clock className="h-3.5 w-3.5" />}
            label="অপেক্ষমাণ"
            value={String(stats.pendingCount)}
            tone={stats.pendingCount > 0 ? "primary" : "muted"}
          />
        </div>
      )}

      {/* Mode banner */}
      {mode === "auto" && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-amber-700 dark:text-amber-400">অটো পেমেন্ট শীঘ্রই আসছে</div>
            <p className="text-xs text-amber-700/90 dark:text-amber-400/90">
              পেমেন্ট গেটওয়ে API যুক্ত হলে রিচার্জ তাৎক্ষণিকভাবে অনুমোদন হবে। ততক্ষণ পর্যন্ত নিচের ম্যানুয়াল প্রক্রিয়া অনুসরণ করুন।
            </p>
          </div>
        </div>
      )}

      {/* Payment instructions card */}
      <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-5 py-3 text-sm font-bold">
          <Smartphone className="h-4 w-4 text-primary" /> ১. পেমেন্ট পাঠান
        </div>
        <div className="p-5">
          <p className="mb-3 text-xs text-muted-foreground sm:text-sm">
            যেকোনো মোবাইল ব্যাংকিং থেকে নিচের নাম্বারে <strong>Send Money</strong> করুন:
          </p>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Smartphone className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">পেমেন্ট নাম্বার</div>
              <div className="select-all text-2xl font-extrabold tracking-wider sm:text-3xl">{payNumber}</div>
              <div className="text-[11px] text-muted-foreground">{payment?.account_type || "Personal / Send Money"}</div>
            </div>
            <button
              onClick={copyNumber}
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "কপি হয়েছে" : "কপি করুন"}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {methods.map((m) => (
              <span key={m} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white ${METHOD_LOGOS[m]?.color ?? "bg-slate-500"}`}>
                  {METHOD_LOGOS[m]?.label ?? "•"}
                </span>
                {m}
              </span>
            ))}
          </div>

          {payment?.instructions && (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{payment.instructions}</span>
            </div>
          )}
        </div>
      </div>

      {/* Form card */}
      <form onSubmit={submit} className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-5 py-3 text-sm font-bold">
          <Upload className="h-4 w-4 text-primary" /> ২. আবেদন জমা দিন
        </div>
        <div className="space-y-4 p-5">
          {/* Quick amounts */}
          <div>
            <label className="mb-2 block text-xs font-semibold">কত টাকা রিচার্জ করবেন?</label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {QUICK_AMOUNTS.map((a) => {
                const selected = String(a) === amount;
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAmount(String(a))}
                    className={`rounded-xl border-2 px-2 py-2.5 text-sm font-bold transition ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/50"}`}
                  >
                    ৳{a}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number" min={MIN_RECHARGE} required
                value={amount} onChange={(e) => setAmount(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-semibold"
                placeholder={`কাস্টম পরিমাণ (কমপক্ষে ৳${MIN_RECHARGE})`}
              />
              <span className="rounded-xl bg-muted px-3 py-2.5 text-xs font-semibold text-muted-foreground">
                ≈ {Math.floor(Number(amount) / 2)} দিন
              </span>
            </div>
          </div>

          {/* Method picker */}
          <div>
            <label className="mb-2 block text-xs font-semibold">পেমেন্ট মাধ্যম</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {methods.map((m) => {
                const selected = method === m;
                const logo = METHOD_LOGOS[m] ?? { color: "bg-slate-500", label: "•" };
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition ${selected ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"}`}
                  >
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ${logo.color}`}>{logo.label}</span>
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          {/* TrxID */}
          <div>
            <label className="mb-1 block text-xs font-semibold">ট্রানজেকশন আইডি / রেফারেন্স</label>
            <input
              required
              value={reference}
              onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
              minLength={REF_RULES[method]?.min ?? 8}
              maxLength={REF_RULES[method]?.max ?? 20}
              placeholder={REF_RULES[method]?.hint ?? "ট্রানজেকশন আইডি"}
              className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-mono uppercase tracking-wider"
            />
            <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Info className="h-3 w-3" /> {REF_RULES[method]?.hint}
            </p>
          </div>

          <button
            type="submit" disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-primary/80 text-base font-bold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            আবেদন জমা দিন
          </button>

          <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            সাধারণত ৫–৩০ মিনিটের মধ্যে অনুমোদন হয়
          </div>
        </div>
      </form>

      {/* History — tabs */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card sm:rounded-3xl">
        <div className="flex items-center gap-1 border-b border-border bg-muted/30 p-1.5">
          <TabBtn active={tab === "recharge"} onClick={() => setTab("recharge")}
            icon={<Receipt className="h-3.5 w-3.5" />} label="রিচার্জ" count={history.length} />
          <TabBtn active={tab === "tx"} onClick={() => setTab("tx")}
            icon={<History className="h-3.5 w-3.5" />} label="লেনদেন" count={txs.length} />
        </div>

        {tab === "recharge" ? (
          history.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">কোনো আবেদন নেই।</p>
          ) : (
            <ul className="divide-y divide-border">
              {history.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-bold text-white ${METHOD_LOGOS[h.method ?? ""]?.color ?? "bg-slate-500"}`}>
                        {METHOD_LOGOS[h.method ?? ""]?.label ?? "৳"}
                      </span>
                      </span>
                      ৳{h.amount} <span className="text-xs font-medium text-muted-foreground">• {h.method}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                      {new Date(h.created_at).toLocaleString("bn-BD")} • <span className="font-mono">{h.reference}</span>
                    </div>
                    {h.admin_notes && <div className="mt-0.5 text-[10px] text-destructive">{h.admin_notes}</div>}
                  </div>
                  <StatusBadge status={h.status} />
                </li>
              ))}
            </ul>
          )
        ) : txs.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">কোনো লেনদেন নেই।</p>
        ) : (
          <ul className="divide-y divide-border">
            {txs.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 p-3 sm:p-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.amount >= 0 ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-destructive/15 text-destructive"}`}>
                    {t.amount >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold sm:text-sm">{TX_LABEL[t.kind] ?? t.kind}</div>
                    <div className="text-[10px] text-muted-foreground">{new Date(t.created_at).toLocaleString("bn-BD")}</div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`text-sm font-bold tabular-nums ${t.amount >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                    {t.amount >= 0 ? "+" : ""}৳{Math.abs(t.amount)}
                  </div>
                  {t.balance_after != null && (
                    <div className="text-[10px] text-muted-foreground">শেষে: ৳{t.balance_after}</div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function StatTile({ icon, label, value, tone }: {
  icon: React.ReactNode; label: string; value: string;
  tone: "emerald" | "amber" | "primary" | "muted";
}) {
  const tones: Record<string, string> = {
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    primary: "border-primary/30 bg-primary/10 text-primary",
    muted: "border-border bg-muted/40 text-muted-foreground",
  };
  return (
    <div className={`rounded-xl border p-2.5 sm:p-3 ${tones[tone]}`}>
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide opacity-90">
        {icon}<span className="truncate">{label}</span>
      </div>
      <div className="mt-1 text-base font-bold text-foreground sm:text-lg">{value}</div>
    </div>
  );
}

function TabBtn({ active, onClick, icon, label, count }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; label: string; count: number;
}) {
  return (
    <button
      type="button" onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
    >
      {icon} {label}
      <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>{count}</span>
    </button>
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
