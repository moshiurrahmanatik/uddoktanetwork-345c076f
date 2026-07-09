import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Copy, Check,
  History, CheckCircle2, XCircle, Clock, Gift, Zap, ShieldCheck,
  Sparkles,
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

// English digits → Bengali digits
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

// Bangla name + online logo + fallback colors for each method
const METHODS: Record<string, { bn: string; logo: string; ring: string; bg: string; short: string }> = {
  bKash:  { bn: "বিকাশ",  logo: "https://logo.clearbit.com/bkash.com",           ring: "ring-pink-500/40",   bg: "bg-pink-500",   short: "বি" },
  Nagad:  { bn: "নগদ",    logo: "https://logo.clearbit.com/nagad.com.bd",         ring: "ring-orange-500/40", bg: "bg-orange-500", short: "ন" },
  Rocket: { bn: "রকেট",   logo: "https://logo.clearbit.com/dutchbanglabank.com",  ring: "ring-purple-500/40", bg: "bg-purple-500", short: "র" },
  Upay:   { bn: "উপায়",   logo: "https://logo.clearbit.com/upaybd.com",           ring: "ring-cyan-500/40",   bg: "bg-cyan-500",   short: "উ" },
  "ব্যাংক": { bn: "ব্যাংক", logo: "https://cdn-icons-png.flaticon.com/128/2830/2830284.png", ring: "ring-slate-500/40", bg: "bg-slate-600", short: "৳" },
};
const bnMethod = (m: string | null | undefined) => (m ? METHODS[m]?.bn ?? m : "—");

// Session-scoped cache of failed logo URLs → skip network, show fallback instantly
const LOGO_FAIL = new Set<string>();

function MethodLogo({ meta }: { meta: { bn: string; logo: string; bg: string; short: string } }) {
  const [failed, setFailed] = useState(() => LOGO_FAIL.has(meta.logo));
  if (failed || !meta.logo) {
    return (
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${meta.bg}`}>
        {meta.short}
      </span>
    );
  }
  return (
    <img
      src={meta.logo}
      alt={meta.bn}
      loading="eager"
      decoding="async"
      // @ts-expect-error non-standard but supported
      fetchpriority="high"
      className="h-5 w-5 shrink-0 rounded-full bg-white object-contain p-0.5"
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

  // ----- Inline validation -----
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
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

  const validate = () => {
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < MIN_RECHARGE) {
      toast.error(`কমপক্ষে ৳${toBn(MIN_RECHARGE)} রিচার্জ করতে হবে`); return null;
    }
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

  const selectedMeta = METHODS[method] ?? METHODS.bKash;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
      </Link>

      {/* Balance strip — colorful gradient */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-pink-500 p-4 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-cyan-300/25 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-90">
              <WalletIcon className="h-3.5 w-3.5" /> ব্যালেন্স
            </div>
            <div className="mt-0.5 text-3xl font-extrabold tracking-tight drop-shadow sm:text-4xl">
              {wLoading ? "—" : isAdmin ? "∞" : `৳${bnMoney(Number(balance) || 0)}`}
            </div>
            {!isAdmin && (
              <div className="mt-0.5 text-[11px] opacity-95">
                দৈনিক ৳{toBn(2)} • ≈ {toBn(Math.max(0, Math.floor((Number(balance) || 0) / 2)))} দিন বাকি
              </div>
            )}
          </div>
          <Link to="/referral" className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-white/20 px-3 py-2 text-xs font-semibold backdrop-blur hover:bg-white/30 sm:inline-flex">
            <Gift className="h-3.5 w-3.5" /> রেফার করুন
          </Link>
        </div>
      </div>

      {/* 3-step guide */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { n: "১", t: "Send Money করুন", c: "from-emerald-400 to-teal-500" },
          { n: "২", t: "TrxID লিখুন", c: "from-sky-400 to-indigo-500" },
          { n: "৩", t: "ব্যালেন্স যোগ", c: "from-pink-400 to-fuchsia-500" },
        ].map((s) => (
          <div key={s.n} className="rounded-xl border border-border bg-card p-2.5 text-center shadow-sm">
            <div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${s.c} text-xs font-extrabold text-white shadow`}>{s.n}</div>
            <div className="mt-1 text-[11px] font-semibold">{s.t}</div>
          </div>
        ))}
      </div>

      {/* Pay-to number — colored by selected method */}
      <div className={`relative overflow-hidden rounded-2xl border-2 p-4 shadow-card ${selectedMeta.bg} text-white`}>
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/20 blur-2xl" />
        <div className="relative mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider opacity-95">
          <MethodLogo meta={selectedMeta} />
          {selectedMeta.bn} নাম্বারে Send Money করুন
        </div>
        <div className="relative flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="select-all break-all font-mono text-2xl font-extrabold tracking-wider drop-shadow sm:text-3xl">{payNumber}</div>
            <div className="text-[11px] opacity-90">{payment?.account_type || "Personal / Send Money"}{mode === "auto" ? " • ⚡ অটো ভেরিফাই" : ""}</div>
          </div>
          <button onClick={copyNumber} type="button"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow hover:bg-white/90">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "কপি হয়েছে" : "কপি"}
          </button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        {/* Amount */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">💰 পরিমাণ (৳)</label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {QUICK_AMOUNTS.map((a, i) => {
              const selected = String(a) === amount;
              const grads = [
                "from-rose-500 to-pink-500",
                "from-orange-500 to-amber-500",
                "from-emerald-500 to-teal-500",
                "from-sky-500 to-blue-500",
                "from-violet-500 to-purple-500",
                "from-fuchsia-500 to-pink-500",
              ];
              return (
                <button key={a} type="button" onClick={() => setAmount(String(a))}
                  className={`rounded-xl border px-2 py-2 text-sm font-bold transition ${selected ? `border-transparent bg-gradient-to-br ${grads[i % grads.length]} text-white shadow-md scale-[1.02]` : "border-border bg-background hover:border-primary/50 hover:bg-muted/50"}`}>
                  ৳{toBn(a)}
                </button>
              );
            })}
          </div>
          <input
            type="number" min={MIN_RECHARGE} required
            value={amount} onChange={(e) => setAmount(e.target.value)}
            className="mt-2 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold"
            placeholder={`কাস্টম (কমপক্ষে ৳${toBn(MIN_RECHARGE)})`}
          />
        </div>

        {/* Method */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">💳 মাধ্যম নির্বাচন করুন</label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {methods.map((m) => {
              const selected = method === m;
              const meta = METHODS[m] ?? { bn: m, logo: "", ring: "ring-slate-500/40", bg: "bg-slate-500", short: "•" };
              return (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-2.5 text-xs font-bold transition ${selected ? `border-transparent ${meta.bg} text-white shadow-md scale-[1.03]` : "border-border bg-background hover:border-primary/50"}`}>
                  <MethodLogo meta={meta} />
                  <span className="truncate">{meta.bn}</span>
                </button>
              );
            })}
          </div>
        </div>


        {/* TrxID + sender */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">TrxID / রেফারেন্স</label>
            <input
              required
              value={reference}
              onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
              minLength={rule.min}
              maxLength={rule.max}
              placeholder={rule.hint}
              aria-invalid={reference.length > 0 && !refValid}
              className={`h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm uppercase tracking-wider ${reference.length === 0 ? "border-border" : refValid ? "border-emerald-500/60" : "border-destructive"}`}
            />
            <p className={`mt-1 text-[10px] ${reference.length === 0 ? "text-muted-foreground" : refValid ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
              {reference.length === 0 ? rule.hint : refValid ? "✓ সঠিক ফরম্যাট" : `✗ ${rule.hint}`}
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">প্রেরকের নাম্বার <span className="text-destructive">*</span></label>
            <input
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              placeholder="01XXXXXXXXX" inputMode="numeric" required
              aria-invalid={senderPhone.length > 0 && !phoneValid}
              className={`h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm tracking-wider ${senderPhone.length === 0 ? "border-border" : phoneValid ? "border-emerald-500/60" : "border-destructive"}`}
            />
            <p className={`mt-1 text-[10px] ${senderPhone.length === 0 ? "text-muted-foreground" : phoneValid ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
              {senderPhone.length === 0 ? "১১ ডিজিটের নাম্বার (01…)" : phoneValid ? "✓ সঠিক নাম্বার" : "✗ ১১ ডিজিটের নাম্বার (01…)"}
            </p>
          </div>
        </div>

        {/* Submit */}
        {autoEligible ? (
          <div className="space-y-2">
            <button type="button" onClick={autoVerify} disabled={!formValid || autoVerifying || submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-base font-bold text-white shadow-card hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {autoVerifying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
              অটো ভেরিফাই ও তাৎক্ষণিক রিচার্জ
            </button>
            <button type="submit" disabled={!formValid || submitting || autoVerifying}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background text-xs font-semibold text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} অথবা ম্যানুয়াল রিভিউতে পাঠান
            </button>
          </div>
        ) : (
          <button type="submit" disabled={!formValid || submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-card hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            {formValid ? "আবেদন জমা দিন" : "ফর্ম পূরণ করুন"}
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          {autoEligible ? "অটো ভেরিফাইতে সাথে সাথেই ব্যালেন্স যুক্ত হয়" : "সাধারণত ৫–৩০ মিনিটে অনুমোদন"}
        </div>
      </form>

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
                      <div className="font-semibold">৳ {toBn(h.amount)} • {bnMethod(h.method)}</div>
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
