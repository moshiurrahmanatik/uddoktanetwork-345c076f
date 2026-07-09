import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, ArrowRight, Loader2, Copy, Check,
  History, CheckCircle2, XCircle, Clock, Gift, Zap, ShieldCheck, Sparkles,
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
import { verifyPaymonRecharge } from "@/lib/paymon.functions";
import { sendAdminAlert } from "@/lib/admin-alerts.functions";
import { formatBnDateTime, bnNum } from "@/lib/utils";

export const Route = createFileRoute("/recharge")({
  head: () => ({ meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা নেটওয়ার্ক" }] }),
  component: RechargePage,
});

const REF_RULES: Record<string, { min: number; max: number; pattern: RegExp; hint: string }> = {
  bKash:  { min: 10, max: 10, pattern: /^[A-Z0-9]{10}$/,    hint: "১০ অক্ষরের বিকাশ TrxID" },
  Nagad:  { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের নগদ TrxID" },
  Rocket: { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের রকেট TrxID" },
  Upay:   { min: 8,  max: 14, pattern: /^[A-Z0-9]{8,14}$/,  hint: "৮–১৪ অক্ষরের উপায় TrxID" },
  "ব্যাংক": { min: 4, max: 30, pattern: /^[A-Z0-9\-\/]{4,30}$/, hint: "৪–৩০ অক্ষরের ব্যাংক রেফারেন্স" },
};

const QUICK_AMOUNTS = [60, 100, 200, 500, 1000, 2000];

// Real brand logos (Wikimedia Commons — cacheable, no key)
const METHOD_META: Record<string, { label: string; logo?: string; bg: string }> = {
  bKash:  { label: "বিকাশ", logo: "https://upload.wikimedia.org/wikipedia/commons/4/41/BKash_logo.svg", bg: "bg-pink-50 dark:bg-pink-950/30" },
  Nagad:  { label: "নগদ",   logo: "https://upload.wikimedia.org/wikipedia/commons/2/26/Nagad_Logo.svg", bg: "bg-orange-50 dark:bg-orange-950/30" },
  Rocket: { label: "রকেট",  logo: "https://upload.wikimedia.org/wikipedia/commons/8/86/Rocket_mobile_banking_logo.png", bg: "bg-purple-50 dark:bg-purple-950/30" },
  Upay:   { label: "উপায়",  logo: "https://upay.com.bd/assets/img/upay-logo.png", bg: "bg-cyan-50 dark:bg-cyan-950/30" },
  "ব্যাংক": { label: "ব্যাংক", bg: "bg-slate-100 dark:bg-slate-800" },
};

const STEPS = ["পরিমাণ", "পেমেন্ট", "নিশ্চিত করুন"] as const;

function RechargePage() {
  const { user } = useAuth();
  const { wallet, balance, loading: wLoading, isAdmin, refresh: refreshWallet } = useWallet();
  const payment = usePaymentConfig();
  const verifyPaymon = useServerFn(verifyPaymonRecharge);

  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState<string>("100");
  const [method, setMethod] = useState("bKash");
  const [reference, setReference] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [autoVerifying, setAutoVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<RechargeRequest[]>([]);
  const [txs, setTxs] = useState<WalletTx[]>([]);
  const [tab, setTab] = useState<"requests" | "ledger">("requests");

  const methods = payment?.methods?.length ? payment.methods : ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];
  const payNumber = payment?.payment_number || "01336633277";
  const mode = payment?.mode ?? "manual";
  const autoEligible = mode === "auto" && (method === "bKash" || method === "Nagad");

  useEffect(() => {
    if (!user) return;
    listMyRecharges(user.id).then(setHistory as any);
    listMyTransactions(user.id, 50).then(setTxs as any);
  }, [user]);

  useEffect(() => {
    if (!methods.includes(method)) setMethod(methods[0]);
  }, [methods, method]);

  const amt = Number(amount);
  const amountValid = Number.isFinite(amt) && amt >= MIN_RECHARGE;

  const rule = REF_RULES[method] ?? REF_RULES.bKash;
  const refValid = useMemo(() => {
    return z.string().trim().toUpperCase().min(rule.min).max(rule.max).regex(rule.pattern).safeParse(reference).success;
  }, [reference, rule]);
  const phoneValid = /^01[0-9]{9}$/.test(senderPhone);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(payNumber);
      setCopied(true);
      toast.success("নাম্বার কপি হয়েছে");
      setTimeout(() => setCopied(false), 2000);
    } catch { toast.error("কপি করা যায়নি"); }
  };

  const next = () => {
    if (step === 0 && !amountValid) { toast.error(`কমপক্ষে ৳${MIN_RECHARGE}`); return; }
    setStep((s) => Math.min(2, s + 1));
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  const resetFlow = () => {
    setReference(""); setSenderPhone(""); setStep(0);
  };

  const submit = async () => {
    if (!user) return;
    if (!refValid) { toast.error(`অবৈধ TrxID — ${rule.hint}`); return; }
    if (!phoneValid) { toast.error("সঠিক ১১ ডিজিটের নাম্বার দিন"); return; }
    setSubmitting(true);
    try {
      const ref = reference.trim().toUpperCase();
      await createRechargeRequest({
        user_id: user.id, amount: amt, method, reference: ref,
        screenshot_url: null, sender_msisdn: senderPhone,
      });
      sendAdminAlert({ data: {
        kind: "recharge", title: "নতুন রিচার্জ আবেদন",
        body: `৳${amt} • ${method} • ${senderPhone} • ${ref}`, link: "/admin",
      }}).catch(() => {});
      toast.success("আবেদন জমা হয়েছে — শীঘ্রই অনুমোদন হবে");
      resetFlow();
      const updated = await listMyRecharges(user.id);
      setHistory(updated as any);
    } catch (err: any) {
      toast.error(err?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally { setSubmitting(false); }
  };

  const autoVerify = async () => {
    if (!user) return;
    if (!refValid) { toast.error(`অবৈধ TrxID — ${rule.hint}`); return; }
    if (!phoneValid) { toast.error("সঠিক নাম্বার দিন"); return; }
    setAutoVerifying(true);
    try {
      const ref = reference.trim().toUpperCase();
      const res = await verifyPaymon({
        data: { amount: amt, method, reference: ref, senderMsisdn: senderPhone, screenshot_path: null },
      });
      if (res.verified) {
        toast.success(`✅ ভেরিফাইড! নতুন ব্যালেন্স: ৳${res.new_balance ?? "—"}`);
        resetFlow();
        await Promise.all([
          refreshWallet(),
          listMyRecharges(user.id).then(setHistory as any),
          listMyTransactions(user.id, 50).then(setTxs as any),
        ]);
      } else {
        toast.error(`ভেরিফাই ব্যর্থ — ${res.error ?? "মিল পাওয়া যায়নি"}। ম্যানুয়াল রিভিউতে গেছে।`);
        const updated = await listMyRecharges(user.id);
        setHistory(updated as any);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "ভেরিফাই করা যায়নি");
    } finally { setAutoVerifying(false); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
      </Link>

      {/* Balance strip */}
      <div className="flex items-center justify-between rounded-2xl border border-primary/30 bg-gradient-to-r from-primary to-primary/80 p-4 text-primary-foreground shadow-card">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-90">
            <WalletIcon className="h-3.5 w-3.5" /> ব্যালেন্স
          </div>
          <div className="mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {wLoading ? "—" : isAdmin ? "∞" : `৳${bnNum((balance as number).toFixed(2))}`}
          </div>
          {!isAdmin && (
            <div className="mt-0.5 text-[11px] opacity-90">
              দৈনিক ৳২ • ≈ {bnNum(Math.max(0, Math.floor((Number(balance) || 0) / 2)))} দিন বাকি
            </div>
          )}
        </div>
        <Link to="/referral" className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold backdrop-blur hover:bg-white/25 sm:inline-flex">
          <Gift className="h-3.5 w-3.5" /> রেফার করুন
        </Link>
      </div>

      {/* Wizard card */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        {/* Stepper */}
        <div className="mb-5 flex items-center gap-2">
          {STEPS.map((label, i) => {
            const active = i === step, done = i < step;
            return (
              <div key={label} className="flex flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => i < step && setStep(i)}
                  disabled={i > step}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition ${
                    done ? "bg-emerald-500 text-white" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : bnNum(i + 1)}
                </button>
                <span className={`hidden text-xs font-semibold sm:inline ${active ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
                {i < STEPS.length - 1 && <div className={`h-0.5 flex-1 rounded ${done ? "bg-emerald-500" : "bg-muted"}`} />}
              </div>
            );
          })}
        </div>

        {/* Step 1: Amount */}
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">কত টাকা রিচার্জ করবেন?</label>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {QUICK_AMOUNTS.map((a) => {
                  const selected = String(a) === amount;
                  return (
                  <button key={a} type="button" onClick={() => setAmount(String(a))}
                    className={`rounded-lg border px-2 py-2 text-sm font-semibold transition ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"}`}>
                    ৳{bnNum(a)}
                  </button>
                );
              })}
            </div>
            <input
              type="number" min={MIN_RECHARGE}
              value={amount} onChange={(e) => setAmount(e.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold"
              placeholder={`কাস্টম (কমপক্ষে ৳${bnNum(MIN_RECHARGE)})`}
            />
            {amountValid && (
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                ৳{bnNum(amt)} দিয়ে ≈ <strong>{bnNum(Math.floor(amt / 2))} দিন</strong> চলবে
              </p>
            )}
            </div>
            <button type="button" onClick={next} disabled={!amountValid}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50">
              পরবর্তী <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Step 2: Payment */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">মাধ্যম বাছাই করুন</label>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {methods.map((m) => {
                  const selected = method === m;
                  const meta = METHOD_META[m] ?? { label: m, bg: "bg-muted" };
                  return (
                    <button key={m} type="button" onClick={() => setMethod(m)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2.5 text-[11px] font-semibold transition ${selected ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border bg-background hover:border-primary/50"}`}>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md ${meta.bg}`}>
                        {meta.logo ? (
                          <img src={meta.logo} alt={meta.label} className="h-6 w-6 object-contain" loading="lazy" />
                        ) : (
                          <span className="text-xs font-bold">৳</span>
                        )}
                      </span>
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">এই নাম্বারে ৳{bnNum(amt)} Send Money করুন</div>
              <div className="mt-1 flex items-center gap-2">
                <div className="min-w-0 flex-1 select-all break-all font-mono text-xl font-extrabold tracking-wider sm:text-2xl">{bnNum(payNumber)}</div>
                <button onClick={copyNumber} type="button"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:opacity-90">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "হয়েছে" : "কপি"}
                </button>
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">{payment?.account_type || "Personal / Send Money"}</div>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={back}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background text-sm font-semibold hover:bg-muted">
                <ArrowLeft className="h-4 w-4" /> পেছনে
              </button>
              <button type="button" onClick={next}
                className="inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:opacity-90">
                পাঠিয়েছি, পরবর্তী <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Confirm */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/50 p-3 text-xs">
              <div className="flex justify-between py-0.5"><span className="text-muted-foreground">পরিমাণ</span><span className="font-bold">৳{bnNum(amt)}</span></div>
              <div className="flex justify-between py-0.5"><span className="text-muted-foreground">মাধ্যম</span><span className="font-semibold">{METHOD_META[method]?.label ?? method}</span></div>
              <div className="flex justify-between py-0.5"><span className="text-muted-foreground">প্রাপক</span><span className="font-mono">{bnNum(payNumber)}</span></div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">TrxID / রেফারেন্স</label>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                minLength={rule.min} maxLength={rule.max}
                placeholder={rule.hint}
                className="h-11 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm uppercase tracking-wider"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{rule.hint}</p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">যে নাম্বার থেকে পাঠিয়েছেন</label>
              <input
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="01XXXXXXXXX" inputMode="numeric"
                className="h-11 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm tracking-wider"
              />
            </div>

            {autoEligible ? (
              <div className="space-y-2">
                <button type="button" onClick={autoVerify} disabled={autoVerifying || submitting || !refValid || !phoneValid}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-base font-bold text-white shadow-card hover:opacity-90 disabled:opacity-50">
                  {autoVerifying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                  অটো ভেরিফাই ও তাৎক্ষণিক রিচার্জ
                </button>
                <button type="button" onClick={submit} disabled={submitting || autoVerifying || !refValid || !phoneValid}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} অথবা ম্যানুয়াল রিভিউতে পাঠান
                </button>
              </div>
            ) : (
              <button type="button" onClick={submit} disabled={submitting || !refValid || !phoneValid}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50">
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                আবেদন জমা দিন
              </button>
            )}

            <div className="flex items-center justify-between">
              <button type="button" onClick={back}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-3.5 w-3.5" /> পেছনে
              </button>
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                {autoEligible ? "সাথে সাথেই যুক্ত হবে" : "৫–৩০ মিনিটে অনুমোদন"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* History tabs */}
      <div className="rounded-2xl border border-border bg-card shadow-card">
        <div className="flex items-center gap-1 border-b border-border p-1">
          <button onClick={() => setTab("requests")}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${tab === "requests" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"}`}>
            <History className="mr-1 inline h-3.5 w-3.5" /> আবেদন
          </button>
          <button onClick={() => setTab("ledger")}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${tab === "ledger" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"}`}>
            <History className="mr-1 inline h-3.5 w-3.5" /> লেনদেন
          </button>
        </div>
        <div className="p-3 sm:p-4">
          {tab === "requests" ? (
            history.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">কোনো আবেদন নেই।</p>
            ) : (
              <div className="space-y-2">
                {history.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-background p-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">৳ {bnNum(h.amount)} • {(h.method && METHOD_META[h.method]?.label) || h.method || "—"}</div>
                      <div className="break-all text-[10px] text-muted-foreground">
                        {formatBnDateTime(h.created_at)} • {h.reference}
                      </div>
                      {h.admin_notes && <div className="mt-0.5 text-[10px] text-destructive">{h.admin_notes}</div>}
                    </div>
                    <StatusBadge status={h.status} />
                  </div>
                ))}
              </div>
            )
          ) : (
            txs.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">কোনো লেনদেন নেই।</p>
            ) : (
              <div className="-mx-3 overflow-x-auto sm:mx-0">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead className="text-[10px] uppercase text-muted-foreground">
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
                        <td className="whitespace-nowrap px-2 py-1.5 text-muted-foreground">{formatBnDateTime(t.created_at)}</td>
                        <td className="px-2 py-1.5">{TX_LABEL[t.kind] ?? t.kind}</td>
                        <td className={`px-2 py-1.5 text-right font-semibold ${t.amount >= 0 ? "text-emerald-500" : "text-destructive"}`}>
                          {t.amount >= 0 ? "+" : ""}{bnNum(t.amount)}
                        </td>
                        <td className="px-2 py-1.5 text-right">{t.balance_after == null ? "—" : bnNum(t.balance_after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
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
  if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>;
  if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
}
