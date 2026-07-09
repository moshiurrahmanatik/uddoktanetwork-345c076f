import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Copy, Check,
  CheckCircle2, XCircle, Clock, Gift, Zap, ShieldCheck,
  Sparkles, ReceiptText, ArrowDownUp,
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
import { formatBnDateTime } from "@/lib/utils";

export const Route = createFileRoute("/recharge")({
  head: () => ({
    meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা নেটওয়ার্ক" }],
    links: [
      { rel: "preconnect", href: "https://logo.clearbit.com", crossOrigin: "" },
      { rel: "preload", as: "image", href: "https://logo.clearbit.com/bkash.com" },
      { rel: "preload", as: "image", href: "https://logo.clearbit.com/nagad.com.bd" },
      { rel: "preload", as: "image", href: "https://logo.clearbit.com/dutchbanglabank.com" },
      { rel: "preload", as: "image", href: "https://logo.clearbit.com/upaybd.com" },
    ],
  }),
  component: RechargePage,
});

const toBn = (n: number | string | null | undefined) => String(n ?? "").replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
const bnMoney = (n: number) => toBn(n.toFixed(2));

const REF_RULES: Record<string, { min: number; max: number; pattern: RegExp; hint: string }> = {
  bKash:  { min: 10, max: 10, pattern: /^[A-Z0-9]{10}$/,    hint: "১০ অক্ষরের বিকাশ TrxID" },
  Nagad:  { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের নগদ TrxID" },
  Rocket: { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের রকেট TrxID" },
  Upay:   { min: 8,  max: 14, pattern: /^[A-Z0-9]{8,14}$/,  hint: "৮–১৪ অক্ষরের উপায় TrxID" },
  "ব্যাংক": { min: 4, max: 30, pattern: /^[A-Z0-9\-\/]{4,30}$/, hint: "৪–৩০ অক্ষরের ব্যাংক রেফারেন্স" },
};

const QUICK_AMOUNTS = [60, 100, 200, 500, 1000, 2000];

const METHODS: Record<string, { bn: string; logo: string; grad: string; short: string }> = {
  bKash:  { bn: "বিকাশ",  logo: "https://logo.clearbit.com/bkash.com",          grad: "from-pink-500 to-rose-500",       short: "বি" },
  Nagad:  { bn: "নগদ",    logo: "https://logo.clearbit.com/nagad.com.bd",        grad: "from-orange-500 to-amber-500",    short: "ন" },
  Rocket: { bn: "রকেট",   logo: "https://logo.clearbit.com/dutchbanglabank.com", grad: "from-purple-500 to-fuchsia-500",  short: "র" },
  Upay:   { bn: "উপায়",   logo: "https://logo.clearbit.com/upaybd.com",          grad: "from-cyan-500 to-sky-500",        short: "উ" },
  "ব্যাংক": { bn: "ব্যাংক", logo: "https://cdn-icons-png.flaticon.com/128/2830/2830284.png", grad: "from-slate-500 to-slate-700", short: "৳" },
};
const bnMethod = (m: string | null | undefined) => (m ? METHODS[m]?.bn ?? m : "—");

const LOGO_FAIL = new Set<string>();

function MethodLogo({ meta, size = 6 }: { meta: { bn: string; logo: string; grad: string; short: string }; size?: number }) {
  const [failed, setFailed] = useState(() => LOGO_FAIL.has(meta.logo));
  const cls = `h-${size} w-${size}`;
  if (failed || !meta.logo) {
    return (
      <span className={`${cls} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${meta.grad} text-[11px] font-bold text-white shadow-sm`}>
        {meta.short}
      </span>
    );
  }
  return (
    <img
      src={meta.logo} alt={meta.bn} loading="eager" decoding="async"
      // @ts-expect-error non-standard
      fetchpriority="high"
      className={`${cls} shrink-0 rounded-full bg-white object-contain p-0.5 shadow-sm ring-1 ring-white/40`}
      onError={() => { LOGO_FAIL.add(meta.logo); setFailed(true); }}
    />
  );
}

function RechargePage() {
  const { user } = useAuth();
  const { wallet, balance, loading: wLoading, isAdmin, refresh: refreshWallet } = useWallet();
  const payment = usePaymentConfig();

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
  const verifyPaymon = useServerFn(verifyPaymonRecharge);

  const methods = payment?.methods?.length ? payment.methods : ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];
  const payNumber = payment?.payment_number || "01336633277";
  const mode = payment?.mode ?? "manual";
  const autoEligible = mode === "auto" && (method === "bKash" || method === "Nagad");

  const amt = Number(amount);
  const amtValid = Number.isFinite(amt) && amt >= MIN_RECHARGE;
  const rule = REF_RULES[method] ?? REF_RULES.bKash;
  const refValid = rule.pattern.test(reference);
  const phoneValid = /^01[0-9]{9}$/.test(senderPhone);
  const formValid = amtValid && refValid && phoneValid;

  useEffect(() => {
    if (!user) return;
    listMyRecharges(user.id).then(setHistory as any);
    listMyTransactions(user.id, 50).then(setTxs as any);
  }, [user]);

  useEffect(() => {
    if (!methods.includes(method)) setMethod(methods[0]);
  }, [methods, method]);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(payNumber);
      setCopied(true);
      toast.success("নাম্বার কপি হয়েছে");
      setTimeout(() => setCopied(false), 2000);
    } catch { toast.error("কপি করা যায়নি"); }
  };

  const validate = () => {
    if (!amtValid) { toast.error(`কমপক্ষে ৳${toBn(MIN_RECHARGE)} রিচার্জ করতে হবে`); return null; }
    if (!phoneValid) { toast.error("সঠিক ১১ ডিজিটের নাম্বার দিন"); return null; }
    const parsed = z.string().trim().toUpperCase().min(rule.min).max(rule.max).regex(rule.pattern).safeParse(reference);
    if (!parsed.success) { toast.error(`অবৈধ ফরম্যাট — ${rule.hint}`); return null; }
    return { amt, ref: parsed.data };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const v = validate(); if (!v) return;
    setSubmitting(true);
    try {
      await createRechargeRequest({
        user_id: user.id, amount: v.amt, method, reference: v.ref,
        screenshot_url: null, sender_msisdn: senderPhone,
      });
      sendAdminAlert({ data: {
        kind: "recharge", title: "নতুন রিচার্জ আবেদন",
        body: `৳${v.amt} • ${bnMethod(method)} • ${senderPhone} • ${v.ref}`,
        link: "/admin",
      }}).catch(() => {});
      toast.success("আবেদন জমা হয়েছে — শীঘ্রই অনুমোদন হবে");
      setReference("");
      const updated = await listMyRecharges(user.id);
      setHistory(updated as any);
    } catch (err: any) {
      toast.error(err?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally { setSubmitting(false); }
  };

  const autoVerify = async () => {
    if (!user) return;
    const v = validate(); if (!v) return;
    setAutoVerifying(true);
    try {
      const res = await verifyPaymon({
        data: { amount: v.amt, method, reference: v.ref, senderMsisdn: senderPhone, screenshot_path: null },
      });
      if (res.verified) {
        toast.success(`✅ ভেরিফাইড! নতুন ব্যালেন্স: ৳${res.new_balance != null ? toBn(res.new_balance) : "—"}`);
        setReference(""); setSenderPhone("");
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

  const methodMeta = METHODS[method] ?? METHODS.bKash;

  return (
    <div className="relative min-h-screen">
      {/* Colorful backdrop */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-cyan-400/30 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-amber-400/25 blur-3xl" />
      </div>

      <div className="mx-auto max-w-2xl space-y-4 pb-8">
        <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>

        {/* Balance glass card */}
        <div className="relative overflow-hidden rounded-3xl border border-white/30 bg-gradient-to-br from-indigo-500/80 via-purple-500/70 to-pink-500/80 p-5 text-white shadow-xl backdrop-blur-xl">
          <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest opacity-90">
                <WalletIcon className="h-3.5 w-3.5" /> বর্তমান ব্যালেন্স
              </div>
              <div className="mt-1 text-4xl font-black tracking-tight drop-shadow-sm sm:text-5xl">
                {wLoading ? "—" : isAdmin ? "∞" : `৳${bnMoney(Number(balance) || 0)}`}
              </div>
              {!isAdmin && (
                <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium backdrop-blur">
                  <Sparkles className="h-3 w-3" /> দৈনিক ৳{toBn(2)} • ≈ {toBn(Math.max(0, Math.floor((Number(balance) || 0) / 2)))} দিন বাকি
                </div>
              )}
            </div>
            <Link to="/referral" className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/30 bg-white/20 px-3 py-2 text-xs font-bold backdrop-blur hover:bg-white/30">
              <Gift className="h-3.5 w-3.5" /> রেফার
            </Link>
          </div>
        </div>

        {/* Pay-to number - glass */}
        <div className="relative overflow-hidden rounded-3xl border border-white/40 bg-white/60 p-4 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
          <div className={`absolute -top-8 -right-8 h-32 w-32 rounded-full bg-gradient-to-br ${methodMeta.grad} opacity-30 blur-2xl`} />
          <div className="relative flex items-center gap-3">
            <MethodLogo meta={methodMeta} size={12} />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">এই {methodMeta.bn} নাম্বারে সেন্ড মানি</div>
              <div className="select-all break-all font-mono text-2xl font-black tracking-wider sm:text-3xl">{payNumber}</div>
              <div className="text-[11px] text-muted-foreground">{payment?.account_type || "Personal / Send Money"}{mode === "auto" ? " • অটো ভেরিফাই" : ""}</div>
            </div>
            <button onClick={copyNumber} type="button"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-br ${methodMeta.grad} px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-90`}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "কপি হয়েছে" : "কপি"}
            </button>
          </div>
        </div>

        {/* Form glass */}
        <form onSubmit={submit} className="space-y-5 rounded-3xl border border-white/40 bg-white/60 p-5 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
          {/* Amount */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-[10px] font-black text-white">১</span>
              পরিমাণ নির্বাচন করুন
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {QUICK_AMOUNTS.map((a) => {
                const selected = String(a) === amount;
                return (
                  <button key={a} type="button" onClick={() => setAmount(String(a))}
                    className={`rounded-xl border px-2 py-2.5 text-sm font-bold transition-all ${
                      selected
                        ? "border-transparent bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md scale-105"
                        : "border-white/50 bg-white/50 backdrop-blur hover:border-emerald-400 hover:scale-105 dark:border-white/10 dark:bg-white/5"
                    }`}>
                    ৳{toBn(a)}
                  </button>
                );
              })}
            </div>
            <input
              type="number" min={MIN_RECHARGE} required
              value={amount} onChange={(e) => setAmount(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-white/50 bg-white/60 px-4 text-sm font-bold backdrop-blur focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-white/5"
              placeholder={`কাস্টম (কমপক্ষে ৳${toBn(MIN_RECHARGE)})`}
            />
          </div>

          {/* Method */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-pink-500 text-[10px] font-black text-white">২</span>
              পেমেন্ট মাধ্যম
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {methods.map((m) => {
                const selected = method === m;
                const meta = METHODS[m] ?? { bn: m, logo: "", grad: "from-slate-500 to-slate-700", short: "•" };
                return (
                  <button key={m} type="button" onClick={() => setMethod(m)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-bold transition-all ${
                      selected
                        ? `border-transparent bg-gradient-to-br ${meta.grad} text-white shadow-md scale-105`
                        : "border-white/50 bg-white/50 backdrop-blur hover:scale-105 dark:border-white/10 dark:bg-white/5"
                    }`}>
                    <MethodLogo meta={meta} size={7} />
                    <span className="truncate">{meta.bn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TrxID + phone */}
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-500 text-[10px] font-black text-white">৩</span>
              পেমেন্টের তথ্য দিন
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <input
                  required value={reference}
                  onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                  minLength={rule.min} maxLength={rule.max} placeholder="TrxID"
                  aria-invalid={reference.length > 0 && !refValid}
                  className={`h-11 w-full rounded-xl border bg-white/60 px-4 font-mono text-sm uppercase tracking-wider backdrop-blur focus:outline-none dark:bg-white/5 ${
                    reference.length === 0 ? "border-white/50 dark:border-white/10"
                    : refValid ? "border-emerald-500" : "border-red-500"
                  }`}
                />
                <p className={`mt-1 text-[10px] font-medium ${
                  reference.length === 0 ? "text-muted-foreground"
                  : refValid ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                }`}>
                  {reference.length === 0 ? rule.hint : refValid ? "✓ সঠিক ফরম্যাট" : `✗ ${rule.hint}`}
                </p>
              </div>
              <div>
                <input
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="প্রেরকের নাম্বার 01XXXXXXXXX" inputMode="numeric" required
                  aria-invalid={senderPhone.length > 0 && !phoneValid}
                  className={`h-11 w-full rounded-xl border bg-white/60 px-4 font-mono text-sm tracking-wider backdrop-blur focus:outline-none dark:bg-white/5 ${
                    senderPhone.length === 0 ? "border-white/50 dark:border-white/10"
                    : phoneValid ? "border-emerald-500" : "border-red-500"
                  }`}
                />
                <p className={`mt-1 text-[10px] font-medium ${
                  senderPhone.length === 0 ? "text-muted-foreground"
                  : phoneValid ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                }`}>
                  {senderPhone.length === 0 ? "১১ ডিজিটের নাম্বার (01…)" : phoneValid ? "✓ সঠিক নাম্বার" : "✗ ১১ ডিজিটের নাম্বার"}
                </p>
              </div>
            </div>
          </div>

          {/* Submit */}
          {autoEligible ? (
            <div className="space-y-2">
              <button type="button" onClick={autoVerify} disabled={!formValid || autoVerifying || submitting}
                className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-base font-black text-white shadow-xl transition hover:opacity-95 hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50">
                {autoVerifying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                অটো ভেরিফাই ও তাৎক্ষণিক রিচার্জ
              </button>
              <button type="submit" disabled={!formValid || submitting || autoVerifying}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/50 bg-white/40 text-xs font-bold text-muted-foreground backdrop-blur hover:bg-white/60 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} অথবা ম্যানুয়াল রিভিউতে পাঠান
              </button>
            </div>
          ) : (
            <button type="submit" disabled={!formValid || submitting}
              className={`inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${methodMeta.grad} text-base font-black text-white shadow-xl transition hover:opacity-95 hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50`}>
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
              {formValid ? "আবেদন জমা দিন" : "ফর্ম পূরণ করুন"}
            </button>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            {autoEligible ? "অটো ভেরিফাইতে সাথে সাথেই ব্যালেন্স যুক্ত হয়" : "সাধারণত ৫–৩০ মিনিটে অনুমোদন"}
          </div>
        </form>

        {/* History tabs - glass */}
        <div className="overflow-hidden rounded-3xl border border-white/40 bg-white/60 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
          <div className="flex items-center gap-1 border-b border-white/40 p-1.5 dark:border-white/10">
            <button onClick={() => setTab("requests")}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                tab === "requests"
                  ? "bg-gradient-to-br from-indigo-500 to-purple-500 text-white shadow-md"
                  : "text-muted-foreground hover:bg-white/50 dark:hover:bg-white/10"
              }`}>
              <ReceiptText className="mr-1 inline h-3.5 w-3.5" /> আবেদন
            </button>
            <button onClick={() => setTab("ledger")}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                tab === "ledger"
                  ? "bg-gradient-to-br from-indigo-500 to-purple-500 text-white shadow-md"
                  : "text-muted-foreground hover:bg-white/50 dark:hover:bg-white/10"
              }`}>
              <ArrowDownUp className="mr-1 inline h-3.5 w-3.5" /> লেনদেন
            </button>
          </div>
          <div className="p-3 sm:p-4">
            {tab === "requests" ? (
              history.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">এখনো কোনো আবেদন নেই।</p>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => {
                    const meta = (h.method && METHODS[h.method]) || METHODS.bKash;
                    return (
                      <div key={h.id} className="flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-white/50 bg-white/50 p-3 text-xs backdrop-blur dark:border-white/10 dark:bg-white/5">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <MethodLogo meta={meta} size={9} />
                          <div className="min-w-0">
                            <div className="font-bold">৳ {toBn(h.amount)} • {bnMethod(h.method)}</div>
                            <div className="break-all text-[10px] text-muted-foreground">
                              {formatBnDateTime(h.created_at)} • {h.reference}
                            </div>
                            {h.admin_notes && <div className="mt-0.5 text-[10px] text-red-500">{h.admin_notes}</div>}
                          </div>
                        </div>
                        <StatusBadge status={h.status} />
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              txs.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">এখনো কোনো লেনদেন নেই।</p>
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
                    <tbody className="divide-y divide-white/40 dark:divide-white/10">
                      {txs.map((t) => (
                        <tr key={t.id}>
                          <td className="whitespace-nowrap px-2 py-1.5 text-muted-foreground">{formatBnDateTime(t.created_at)}</td>
                          <td className="px-2 py-1.5 font-semibold">{(t.kind && TX_LABEL[t.kind]) ?? t.kind ?? "—"}</td>
                          <td className={`px-2 py-1.5 text-right font-bold ${t.amount >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                            {t.amount >= 0 ? "+" : "−"}{toBn(Math.abs(t.amount))}
                          </td>
                          <td className="px-2 py-1.5 text-right">{t.balance_after != null ? toBn(t.balance_after) : "—"}</td>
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
  if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>;
  if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-red-500 to-rose-500 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
}
