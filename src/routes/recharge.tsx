import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Copy, Check,
  CheckCircle2, XCircle, Clock, Gift, Zap, ShieldCheck,
  Sparkles, ArrowDownUp, Send,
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

const METHODS: Record<string, { bn: string; logo: string; ring: string; bg: string; grad: string; short: string }> = {
  bKash:  { bn: "বিকাশ",  logo: "https://logo.clearbit.com/bkash.com",           ring: "ring-pink-400/50",   bg: "bg-pink-500",   grad: "from-pink-500/30 to-rose-500/10",     short: "বি" },
  Nagad:  { bn: "নগদ",    logo: "https://logo.clearbit.com/nagad.com.bd",         ring: "ring-orange-400/50", bg: "bg-orange-500", grad: "from-orange-500/30 to-amber-500/10",   short: "ন" },
  Rocket: { bn: "রকেট",   logo: "https://logo.clearbit.com/dutchbanglabank.com",  ring: "ring-purple-400/50", bg: "bg-purple-500", grad: "from-purple-500/30 to-fuchsia-500/10", short: "র" },
  Upay:   { bn: "উপায়",   logo: "https://logo.clearbit.com/upaybd.com",           ring: "ring-cyan-400/50",   bg: "bg-cyan-500",   grad: "from-cyan-500/30 to-sky-500/10",       short: "উ" },
  "ব্যাংক": { bn: "ব্যাংক", logo: "https://cdn-icons-png.flaticon.com/128/2830/2830284.png", ring: "ring-slate-400/50", bg: "bg-slate-600", grad: "from-slate-500/30 to-zinc-500/10", short: "৳" },
};
const bnMethod = (m: string | null | undefined) => (m ? METHODS[m]?.bn ?? m : "—");

const LOGO_FAIL = new Set<string>();

function MethodLogo({ meta, size = 6 }: { meta: { bn: string; logo: string; bg: string; short: string }; size?: number }) {
  const [failed, setFailed] = useState(() => LOGO_FAIL.has(meta.logo));
  const cls = `h-${size} w-${size}`;
  if (failed || !meta.logo) {
    return (
      <span className={`flex ${cls} shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${meta.bg}`}>
        {meta.short}
      </span>
    );
  }
  return (
    <img
      src={meta.logo} alt={meta.bn} loading="eager" decoding="async"
      // @ts-expect-error non-standard but supported
      fetchpriority="high"
      className={`${cls} shrink-0 rounded-full bg-white object-contain p-0.5 shadow-sm`}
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
  const activeMeta = METHODS[method] ?? METHODS.bKash;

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
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < MIN_RECHARGE) { toast.error(`কমপক্ষে ৳${toBn(MIN_RECHARGE)} রিচার্জ করতে হবে`); return null; }
    if (!reference.trim()) { toast.error("ট্রানজেকশন আইডি দিন"); return null; }
    if (!/^01[0-9]{9}$/.test(senderPhone)) { toast.error("সঠিক ১১ ডিজিটের নাম্বার দিন (01XXXXXXXXX)"); return null; }
    const rule = REF_RULES[method] ?? REF_RULES.bKash;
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

  return (
    <div className="relative mx-auto max-w-3xl">
      {/* Ambient background orbs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className={`absolute -top-24 -left-16 h-72 w-72 rounded-full bg-gradient-to-br ${activeMeta.grad} blur-3xl transition-all duration-700`} />
        <div className="absolute top-40 -right-20 h-72 w-72 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-gradient-to-br from-emerald-400/20 to-cyan-400/5 blur-3xl" />
      </div>

      <div className="space-y-4">
        <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>

        {/* Hero balance — glass */}
        <section className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-5 shadow-xl backdrop-blur-2xl dark:border-white/10 dark:bg-white/5 sm:p-6">
          <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/20" />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground/80 backdrop-blur dark:bg-white/10">
                <WalletIcon className="h-3 w-3" /> বর্তমান ব্যালেন্স
              </div>
              <div className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
                {wLoading ? "—" : isAdmin ? "∞" : <><span className="text-2xl align-top text-muted-foreground">৳</span>{bnMoney(Number(balance) || 0)}</>}
              </div>
              {!isAdmin && (
                <div className="mt-1 text-xs text-muted-foreground">
                  দৈনিক ৳{toBn(2)} • ≈ <span className="font-semibold text-foreground">{toBn(Math.max(0, Math.floor((Number(balance) || 0) / 2)))}</span> দিন বাকি
                </div>
              )}
            </div>
            <Link to="/referral" className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/20 bg-white/20 px-3.5 py-2 text-xs font-semibold text-foreground backdrop-blur transition hover:bg-white/30 dark:bg-white/10 dark:hover:bg-white/20">
              <Gift className="h-3.5 w-3.5 text-primary" /> রেফার করুন
            </Link>
          </div>
        </section>

        {/* Pay-to card — glass */}
        <section className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-4 shadow-lg backdrop-blur-2xl dark:border-white/10 dark:bg-white/5 sm:p-5">
          <div className="flex items-center gap-3">
            <MethodLogo meta={activeMeta} size={12} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Send className="h-3 w-3" /> {activeMeta.bn}-এ Send Money করুন
              </div>
              <div className="select-all break-all font-mono text-2xl font-extrabold tracking-wider sm:text-3xl">{payNumber}</div>
              <div className="text-[11px] text-muted-foreground">
                {payment?.account_type || "Personal / Send Money"}
                {mode === "auto" && <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400"><Zap className="h-2.5 w-2.5" /> অটো</span>}
              </div>
            </div>
            <button onClick={copyNumber} type="button"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/20 bg-white/30 px-4 py-2.5 text-xs font-bold text-foreground backdrop-blur transition hover:bg-white/40 dark:bg-white/10 dark:hover:bg-white/20">
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copied ? "কপি হয়েছে" : "কপি"}
            </button>
          </div>
        </section>

        {/* Form — glass */}
        <form onSubmit={submit} className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-4 shadow-lg backdrop-blur-2xl dark:border-white/10 dark:bg-white/5 sm:p-6">
          <div className="space-y-5">
            {/* Step 1: Amount */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">১</span>
                <label className="text-xs font-semibold">কত টাকা রিচার্জ করবেন?</label>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {QUICK_AMOUNTS.map((a) => {
                  const selected = String(a) === amount;
                  return (
                    <button key={a} type="button" onClick={() => setAmount(String(a))}
                      className={`rounded-xl border px-2 py-2.5 text-sm font-bold transition backdrop-blur ${selected ? "border-primary/60 bg-primary/20 text-primary shadow-sm ring-2 ring-primary/30" : "border-white/20 bg-white/20 hover:border-primary/40 hover:bg-white/30 dark:bg-white/5 dark:hover:bg-white/10"}`}>
                      ৳{toBn(a)}
                    </button>
                  );
                })}
              </div>
              <input
                type="number" min={MIN_RECHARGE} required
                value={amount} onChange={(e) => setAmount(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-white/20 bg-white/20 px-4 text-sm font-semibold backdrop-blur placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 dark:bg-white/5"
                placeholder={`কাস্টম পরিমাণ (কমপক্ষে ৳${toBn(MIN_RECHARGE)})`}
              />
            </div>

            {/* Step 2: Method */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">২</span>
                <label className="text-xs font-semibold">পেমেন্ট মাধ্যম</label>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {methods.map((m) => {
                  const selected = method === m;
                  const meta = METHODS[m] ?? { bn: m, logo: "", ring: "ring-slate-400/40", bg: "bg-slate-500", grad: "", short: "•" };
                  return (
                    <button key={m} type="button" onClick={() => setMethod(m)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-semibold backdrop-blur transition ${selected ? `border-primary/60 bg-white/30 shadow-sm ring-2 ${meta.ring} dark:bg-white/10` : "border-white/20 bg-white/20 hover:border-primary/40 hover:bg-white/30 dark:bg-white/5 dark:hover:bg-white/10"}`}>
                      <MethodLogo meta={meta} size={8} />
                      <span className="truncate">{meta.bn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Details */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">৩</span>
                <label className="text-xs font-semibold">পেমেন্টের বিবরণ</label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">TrxID / রেফারেন্স</label>
                  <input
                    required value={reference}
                    onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                    minLength={rule.min} maxLength={rule.max} placeholder={rule.hint}
                    aria-invalid={reference.length > 0 && !refValid}
                    className={`h-11 w-full rounded-xl border bg-white/20 px-4 font-mono text-sm uppercase tracking-wider backdrop-blur focus:outline-none focus:ring-2 dark:bg-white/5 ${reference.length === 0 ? "border-white/20 focus:ring-primary/20" : refValid ? "border-emerald-500/60 focus:ring-emerald-500/20" : "border-destructive/60 focus:ring-destructive/20"}`}
                  />
                  <p className={`mt-1 text-[10px] ${reference.length === 0 ? "text-muted-foreground" : refValid ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                    {reference.length === 0 ? rule.hint : refValid ? "✓ সঠিক ফরম্যাট" : `✗ ${rule.hint}`}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">প্রেরকের নাম্বার</label>
                  <input
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
                    placeholder="01XXXXXXXXX" inputMode="numeric" required
                    aria-invalid={senderPhone.length > 0 && !phoneValid}
                    className={`h-11 w-full rounded-xl border bg-white/20 px-4 font-mono text-sm tracking-wider backdrop-blur focus:outline-none focus:ring-2 dark:bg-white/5 ${senderPhone.length === 0 ? "border-white/20 focus:ring-primary/20" : phoneValid ? "border-emerald-500/60 focus:ring-emerald-500/20" : "border-destructive/60 focus:ring-destructive/20"}`}
                  />
                  <p className={`mt-1 text-[10px] ${senderPhone.length === 0 ? "text-muted-foreground" : phoneValid ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                    {senderPhone.length === 0 ? "১১ ডিজিটের নাম্বার (01…)" : phoneValid ? "✓ সঠিক নাম্বার" : "✗ ১১ ডিজিটের নাম্বার (01…)"}
                  </p>
                </div>
              </div>
            </div>

            {/* Submit */}
            {autoEligible ? (
              <div className="space-y-2">
                <button type="button" onClick={autoVerify} disabled={!formValid || autoVerifying || submitting}
                  className="group relative inline-flex h-13 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-500 to-teal-500 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:shadow-xl hover:shadow-emerald-500/40 disabled:cursor-not-allowed disabled:opacity-50">
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 opacity-0 transition group-hover:opacity-100" />
                  {autoVerifying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                  অটো ভেরিফাই ও তাৎক্ষণিক রিচার্জ
                </button>
                <button type="submit" disabled={!formValid || submitting || autoVerifying}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 text-xs font-semibold text-muted-foreground backdrop-blur transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/5">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} অথবা ম্যানুয়াল রিভিউতে পাঠান
                </button>
              </div>
            ) : (
              <button type="submit" disabled={!formValid || submitting}
                className="group relative inline-flex h-13 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-primary to-primary/80 py-3.5 text-base font-bold text-primary-foreground shadow-lg shadow-primary/30 transition hover:shadow-xl hover:shadow-primary/40 disabled:cursor-not-allowed disabled:opacity-50">
                <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 opacity-0 transition group-hover:opacity-100" />
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                {formValid ? "আবেদন জমা দিন" : "সব ঘর পূরণ করুন"}
              </button>
            )}

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {autoEligible ? "অটো ভেরিফাইতে সাথে সাথেই ব্যালেন্স যুক্ত হয়" : "সাধারণত ৫–৩০ মিনিটে অনুমোদন"}
            </div>
          </div>
        </form>

        {/* History — glass */}
        <section className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 shadow-lg backdrop-blur-2xl dark:border-white/10 dark:bg-white/5">
          <div className="flex items-center gap-1 border-b border-white/10 p-1.5">
            <button onClick={() => setTab("requests")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${tab === "requests" ? "bg-white/30 text-foreground shadow-sm backdrop-blur dark:bg-white/10" : "text-muted-foreground hover:bg-white/20 dark:hover:bg-white/5"}`}>
              <Clock className="h-3.5 w-3.5" /> আবেদন
            </button>
            <button onClick={() => setTab("ledger")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${tab === "ledger" ? "bg-white/30 text-foreground shadow-sm backdrop-blur dark:bg-white/10" : "text-muted-foreground hover:bg-white/20 dark:hover:bg-white/5"}`}>
              <ArrowDownUp className="h-3.5 w-3.5" /> লেনদেন
            </button>
          </div>
          <div className="p-3 sm:p-4">
            {tab === "requests" ? (
              history.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">কোনো আবেদন নেই।</p>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => {
                    const meta = h.method ? METHODS[h.method] ?? null : null;
                    return (
                      <div key={h.id} className="flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-white/20 bg-white/20 p-3 text-xs backdrop-blur dark:bg-white/5">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          {meta && <MethodLogo meta={meta} size={8} />}
                          <div className="min-w-0">
                            <div className="font-bold">৳ {toBn(h.amount)} • <span className="text-muted-foreground">{bnMethod(h.method)}</span></div>
                            <div className="break-all text-[10px] text-muted-foreground">
                              {formatBnDateTime(h.created_at)} • {h.reference}
                            </div>
                            {h.admin_notes && <div className="mt-0.5 text-[10px] text-destructive">{h.admin_notes}</div>}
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
                <p className="py-8 text-center text-xs text-muted-foreground">কোনো লেনদেন নেই।</p>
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
                    <tbody className="divide-y divide-white/10">
                      {txs.map((t) => (
                        <tr key={t.id}>
                          <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">{formatBnDateTime(t.created_at)}</td>
                          <td className="px-2 py-2">{TX_LABEL[t.kind] ?? t.kind}</td>
                          <td className={`px-2 py-2 text-right font-semibold ${t.amount >= 0 ? "text-emerald-500" : "text-destructive"}`}>
                            {t.amount >= 0 ? "+" : "−"}{toBn(Math.abs(t.amount))}
                          </td>
                          <td className="px-2 py-2 text-right">{t.balance_after != null ? toBn(t.balance_after) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        </section>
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
  if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 backdrop-blur dark:text-emerald-400"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>;
  if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive backdrop-blur"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>;
  return <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 backdrop-blur dark:text-amber-400"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
}
