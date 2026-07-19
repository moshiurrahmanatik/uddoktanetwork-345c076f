import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Copy, Check,
  History, CheckCircle2, XCircle, Clock, Gift, Zap, ShieldCheck,
  Sparkles, X, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useWallet } from "@/hooks/use-wallet";
import { usePaymentConfig } from "@/lib/use-payment-config";
import { useZinipayConfig } from "@/lib/use-zinipay-config";
import {
  createRechargeRequest, listMyRecharges, listMyTransactions,
  type RechargeRequest, type WalletTx, MIN_RECHARGE,
} from "@/lib/wallet";
import { verifyPaymonRecharge } from "@/lib/paymon.functions";
import { createZinipayPayment, cancelAutoPayment, verifyAndApproveZinipay } from "@/lib/zinipay.functions";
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

const QUICK_AMOUNTS = [10, 20, 50, 100, 500, 1000];

// Bangla name + online logo + fallback colors for each method
const METHODS: Record<string, { bn: string; logo: string; ring: string; bg: string; short: string }> = {
  bKash:  { bn: "বিকাশ",  logo: "https://logo.clearbit.com/bkash.com",           ring: "ring-pink-500/40",   bg: "bg-pink-500",   short: "বি" },
  Nagad:  { bn: "নগদ",    logo: "https://logo.clearbit.com/nagad.com.bd",         ring: "ring-orange-500/40", bg: "bg-orange-500", short: "ন" },
  Rocket: { bn: "রকেট",   logo: "https://logo.clearbit.com/dutchbanglabank.com",  ring: "ring-purple-500/40", bg: "bg-purple-500", short: "র" },
  Upay:   { bn: "উপায়",   logo: "https://logo.clearbit.com/upaybd.com",           ring: "ring-cyan-500/40",   bg: "bg-cyan-500",   short: "উ" },
  "ব্যাংক": { bn: "ব্যাংক", logo: "https://cdn-icons-png.flaticon.com/128/2830/2830284.png", ring: "ring-slate-500/40", bg: "bg-slate-600", short: "৳" },
};
const bnMethod = (m: string | null | undefined) => (m ? METHODS[m]?.bn ?? m : "—");

// Persistent cache of failed logo URLs (localStorage) → skip network, show fallback instantly
const LOGO_FAIL_KEY = "recharge_logo_fail_v1";
const LOGO_FAIL = new Set<string>(
  (() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(window.localStorage.getItem(LOGO_FAIL_KEY) || "[]") as string[]; }
    catch { return []; }
  })(),
);
const persistLogoFail = () => {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(LOGO_FAIL_KEY, JSON.stringify([...LOGO_FAIL])); } catch {}
};

function MethodLogo({ meta }: { meta: { bn: string; logo: string; bg: string; short: string; ring?: string } }) {
  const [failed, setFailed] = useState(() => LOGO_FAIL.has(meta.logo));
  const [loaded, setLoaded] = useState(false);
  if (failed || !meta.logo) {
    return (
      <span
        title={`${meta.bn} — লোগো লোড হয়নি`}
        className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ring-1 ring-white/40 ${meta.bg}`}
      >
        {meta.short}
        <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-destructive ring-1 ring-white" aria-hidden />
      </span>
    );
  }
  return (
    <span className={`relative flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ${loaded ? "" : "animate-pulse bg-muted"}`}>
      <img
        src={meta.logo}
        alt={meta.bn}
        loading="eager"
        decoding="async"
        // @ts-expect-error non-standard but supported
        fetchpriority="high"
        className={`h-5 w-5 object-contain p-0.5 transition-opacity duration-200 ${loaded ? "opacity-100" : "opacity-0"}`}
        onLoad={() => setLoaded(true)}
        onError={() => { LOGO_FAIL.add(meta.logo); persistLogoFail(); setFailed(true); }}
      />
    </span>
  );
}

function RechargePage() {
  const { user } = useAuth();
  const { wallet, balance, loading: wLoading, isAdmin, refresh: refreshWallet } = useWallet();
  const payment = usePaymentConfig();
  const zinipay = useZinipayConfig();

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
  const [showHistory, setShowHistory] = useState(false);
  const [selected, setSelected] = useState<RechargeRequest | null>(null);
  const prevStatusRef = useRef<Map<string, RechargeRequest["status"]>>(new Map());
  const verifyPaymon = useServerFn(verifyPaymonRecharge);
  const startZinipay = useServerFn(createZinipayPayment);
  const cancelAuto = useServerFn(cancelAutoPayment);
  const verifyZp = useServerFn(verifyAndApproveZinipay);
  const [zpLoading, setZpLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const doCancelAuto = async (id: string, silent = false) => {
    setCancellingId(id);
    try {
      const res = await cancelAuto({ data: { requestId: id } });
      if (res.ok) {
        if (!silent) toast.success("অটো পেমেন্ট বাতিল হয়েছে");
        if (user) listMyRecharges(user.id).then(setHistory as any);
      } else if (!silent) {
        toast.error((res as any).error ?? "বাতিল করা যায়নি");
      }
    } catch (e: any) {
      if (!silent) toast.error(e?.message ?? "বাতিল করা যায়নি");
    } finally { setCancellingId(null); }
  };

  // Handle return from hosted checkout: ?zp=cancel|success&ref=<id>
  useEffect(() => {
    if (typeof window === "undefined" || !user) return;
    const params = new URLSearchParams(window.location.search);
    const zp = params.get("zp");
    const ref = params.get("ref");
    if (!zp || !ref) return;
    const clean = () => window.history.replaceState({}, "", window.location.pathname);
    if (zp === "cancel") {
      doCancelAuto(ref, true).finally(() => {
        toast.info("অটো পেমেন্ট বাতিল করা হয়েছে — চাইলে আবার চেষ্টা করুন");
        clean();
      });
    } else if (zp === "success") {
      toast.loading("পেমেন্ট ভেরিফাই হচ্ছে…", { id: "zp-verify" });
      clean();
      // Retry a few times — verify endpoint sometimes lags right after redirect
      (async () => {
        for (let i = 0; i < 6; i++) {
          try {
            const r = await verifyZp({ data: { requestId: ref } });
            if ((r as any).ok) {
              toast.success("রিচার্জ অনুমোদিত ✅ — ব্যালেন্স যোগ হয়েছে", { id: "zp-verify" });
              if (user) {
                listMyRecharges(user.id).then(setHistory as any);
                listMyTransactions(user.id, 50).then(setTxs as any);
              }
              refreshWallet();
              return;
            }
          } catch { /* retry */ }
          await new Promise((res) => setTimeout(res, 2500));
        }
        toast.info("ভেরিফিকেশন এখনও সম্পন্ন হয়নি — কিছুক্ষণ পর আপডেট হবে", { id: "zp-verify" });
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const methods = payment?.methods?.length ? payment.methods : ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];
  const payNumber = payment?.payment_number || "01336633277";
  const mode = payment?.mode ?? "manual";
  const autoEligible = mode === "auto" && (method === "bKash" || method === "Nagad");

  // ----- Inline validation -----
  // Mirror server trigger exactly: COALESCE(zinipay_config.min_amount, 10), floor 1.
  const rawMin = zinipay?.min_amount;
  const effectiveMin = Math.max(1, Number.isFinite(Number(rawMin)) && Number(rawMin) > 0 ? Number(rawMin) : 10);
  const amt = Number(amount);
  const amtValid = Number.isFinite(amt) && amt >= effectiveMin;
  const rule = REF_RULES[method] ?? REF_RULES.bKash;
  const refValid = rule.pattern.test(reference);
  const phoneValid = /^01[0-9]{9}$/.test(senderPhone);
  const formValid = amtValid && refValid && phoneValid;

  useEffect(() => {
    if (!user) return;
    listMyRecharges(user.id).then(setHistory as any);
    listMyTransactions(user.id, 50).then(setTxs as any);
  }, [user]);

  // Detect status transitions (pending → approved/rejected) and toast
  useEffect(() => {
    const prev = prevStatusRef.current;
    for (const h of history) {
      const old = prev.get(h.id);
      if (old === "pending" && h.status !== "pending") {
        if (h.status === "approved") {
          toast.success(`রিচার্জ অনুমোদিত ✅ — ৳${toBn(h.amount)} যোগ হয়েছে`);
          refreshWallet();
        } else if (h.status === "rejected") {
          toast.error(`রিচার্জ প্রত্যাখ্যাত ❌ — ৳${toBn(h.amount)}`);
        }
        if (selected?.id === h.id) setSelected(h);
      }
    }
    prevStatusRef.current = new Map(history.map((h) => [h.id, h.status]));
  }, [history, refreshWallet, selected?.id]);

  // Auto-refresh polling while there is any pending request
  useEffect(() => {
    if (!user) return;
    const hasPending = history.some((h) => h.status === "pending");
    if (!hasPending) return;
    const t = setInterval(() => {
      listMyRecharges(user.id).then(setHistory as any).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [user, history]);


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
    if (!Number.isFinite(amt) || amt < effectiveMin) {
      toast.error(`কমপক্ষে ৳${toBn(effectiveMin)} রিচার্জ করতে হবে`); return null;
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
      const msg = String(err?.message ?? "");
      if (/কমপক্ষে|check_violation|min_amount/i.test(msg)) {
        toast.error(`সর্বনিম্ন রিচার্জ ৳${toBn(effectiveMin)} — ${msg}`);
      } else {
        toast.error(msg || "জমা দিতে সমস্যা হয়েছে");
      }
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

  const daysLeft = Math.max(0, Math.floor((Number(balance) || 0) / 2));
  const zpEnabled = !!zinipay?.enabled;
  const [payTab, setPayTab] = useState<"instant" | "manual">(zpEnabled ? "instant" : "manual");
  useEffect(() => { setPayTab(zpEnabled ? "instant" : "manual"); }, [zpEnabled]);

  return (
    <div className="mx-auto max-w-lg space-y-5 pb-8">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>
        <Link to="/referral" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:border-primary/40 hover:text-foreground">
          <Gift className="h-3 w-3" /> রেফার করুন
        </Link>
      </div>

      {/* Hero balance — glass card with subtle gradient border */}
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary via-primary to-primary/80 p-5 text-primary-foreground shadow-card">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-white/5 blur-3xl" aria-hidden />
        <div className="relative">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur">
            <WalletIcon className="h-3 w-3" /> আমার ব্যালেন্স
          </div>
          <div className="mt-3 text-[44px] font-extrabold leading-none tracking-tight sm:text-5xl">
            {wLoading ? "—" : isAdmin ? "∞" : `৳${bnMoney(Number(balance) || 0)}`}
          </div>
          {!isAdmin && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full bg-white/15 px-2.5 py-1 backdrop-blur">দৈনিক ফি ৳{toBn(2)}</span>
              <span className="rounded-full bg-white/15 px-2.5 py-1 backdrop-blur">≈ {toBn(daysLeft)} দিন বাকি</span>
            </div>
          )}
        </div>
      </div>

      {/* Pending banner */}
      {(() => {
        const pending = history.filter((h) => h.status === "pending");
        if (pending.length === 0) return null;
        return (
          <div className="animate-fade-in rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 shadow-card">
            <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 animate-pulse" /> {toBn(pending.length)}টি পেন্ডিং</span>
              <span className="inline-flex items-center gap-1 text-[9px] font-medium normal-case text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> রিফ্রেশ হচ্ছে</span>
            </div>
            <div className="space-y-1.5">
              {pending.slice(0, 3).map((p) => {
                const isAuto = p.method === "অটো পেমেন্ট";
                return (
                  <div key={p.id} className="flex w-full items-center gap-2 rounded-lg bg-background/60 px-3 py-2 text-xs transition hover:bg-background hover:shadow-sm">
                    <button type="button" onClick={() => setSelected(p)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">৳ {toBn(p.amount)} • {bnMethod(p.method)}</div>
                        <div className="truncate text-[10px] text-muted-foreground">{formatBnDateTime(p.created_at)} • {p.reference}</div>
                      </div>
                      <StatusBadge status={p.status} />
                    </button>
                    {isAuto ? (
                      <button
                        type="button"
                        disabled={cancellingId === p.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm("এই অটো পেমেন্ট বাতিল করবেন?")) doCancelAuto(p.id);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-[10px] font-bold text-destructive hover:bg-destructive/20 disabled:opacity-50"
                        aria-label="অটো পেমেন্ট বাতিল করুন"
                      >
                        {cancellingId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                        বাতিল
                      </button>
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {selected && <RechargeDetailModal req={selected} onClose={() => setSelected(null)} />}

      {/* STEP 1 — Amount */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        <StepHeader n={1} title="কত টাকা রিচার্জ করবেন?" hint={`কমপক্ষে ৳${toBn(effectiveMin)}`} />
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {QUICK_AMOUNTS.map((a) => {
            const active = String(a) === amount;
            return (
              <button key={a} type="button" onClick={() => setAmount(String(a))}
                className={`rounded-lg border px-2 py-2 text-sm font-semibold transition ${active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-background hover:border-primary/50"}`}>
                ৳{toBn(a)}
              </button>
            );
          })}
        </div>
        <div className="relative mt-2.5">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">৳</span>
          <input
            type="number" min={effectiveMin} required
            value={amount} onChange={(e) => setAmount(e.target.value)}
            className={`h-11 w-full rounded-lg border bg-background pl-7 pr-3 text-base font-bold ${!amount || amtValid ? "border-border" : "border-destructive"}`}
            placeholder={`কাস্টম পরিমাণ`}
          />
        </div>
        {amount && !amtValid ? (
          <p className="mt-2 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1.5 text-[11px] font-semibold text-destructive">
            সর্বনিম্ন রিচার্জ ৳{toBn(effectiveMin)} — অনুগ্রহ করে ৳{toBn(effectiveMin)} বা তার বেশি দিন।
          </p>
        ) : (
          <p className="mt-2 text-[11px] text-muted-foreground">
            বর্তমানে কার্যকর সর্বনিম্ন: <span className="font-bold text-foreground">৳{toBn(effectiveMin)}</span>
            {amtValid && !isAdmin && (
              <> • ৳{toBn(amt)} দিয়ে দৈনিক ৳{toBn(2)} ফিতে ≈ <span className="font-bold text-foreground">{toBn(Math.floor(amt / 2))} দিন</span> চলবে</>
            )}
          </p>
        )}
      </section>

      {/* STEP 2 — Pay method (auto payment prioritized) */}
      <section className="rounded-2xl border border-border bg-card shadow-card">
        <div className="px-4 pt-4 sm:px-5 sm:pt-5">
          <StepHeader n={2} title="কীভাবে পে করবেন?" hint={zpEnabled ? "অটো পেমেন্টে ব্যালেন্স সাথে সাথেই যোগ হয়" : "Send Money করে TrxID দিন"} />
        </div>

        {/* --- INSTANT (auto) — prioritized, always shown first when enabled --- */}
        {zpEnabled && payTab === "instant" && (
          <div className="px-4 pb-4 sm:px-5">
            <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-500/50 bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent p-4 shadow-[0_0_0_4px_rgba(16,185,129,0.08)]">
              <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-emerald-500/10 blur-2xl" aria-hidden />
              <div className="relative">
                <div className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-400">
                  বিকাশ / নগদ / রকেট / কার্ড — কোনো TrxID লাগবে না
                </div>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase text-muted-foreground">পে করবেন</div>
                    <div className="text-3xl font-extrabold tracking-tight">৳{toBn(amount || "0")}</div>
                  </div>
                  <ShieldCheck className="h-8 w-8 text-emerald-500/70" />
                </div>
                <button
                  type="button"
                  disabled={zpLoading || !amtValid || !user}
                  onClick={async () => {
                    if (!amtValid) { toast.error(`কমপক্ষে ৳${toBn(effectiveMin)} দিন`); return; }
                    setZpLoading(true);
                    try {
                      const res = await startZinipay({ data: { amount: Number(amount) } });
                      if (res.ok && res.payment_url) {
                        toast.success("পেমেন্ট পেজে নিয়ে যাওয়া হচ্ছে…");
                        window.location.href = res.payment_url;
                      } else {
                        const err = String((res as any).error ?? "");
                        if (/কমপক্ষে|min/i.test(err)) {
                          toast.error(`সর্বনিম্ন রিচার্জ ৳${toBn(effectiveMin)} — ${err}`);
                        } else {
                          toast.error(err || "পেমেন্ট শুরু করা যায়নি");
                        }
                      }
                    } catch (e: any) {
                      toast.error(e?.message ?? "পেমেন্ট শুরু করা যায়নি");
                    } finally { setZpLoading(false); }
                  }}
                  aria-label="অটো পেমেন্ট"
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-base font-bold text-white shadow-card hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {zpLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                  রিচার্জ করুন
                </button>
                <p className="mt-2 text-center text-[10px] text-muted-foreground">
                  পেমেন্ট সফল হলে ব্যালেন্স সাথে সাথেই যোগ হয়ে যাবে।
                </p>
              </div>
            </div>

            {/* Discreet manual fallback link */}
            <button type="button" onClick={() => setPayTab("manual")}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-semibold text-primary hover:text-primary/80 hover:underline">
              <WalletIcon className="h-3 w-3" /> <span className="text-muted-foreground">অথবা</span> ম্যানুয়াল Send Money করে TrxID দিন
            </button>
          </div>
        )}

        {/* Back-to-auto hint when user picked manual */}
        {zpEnabled && payTab === "manual" && (
          <div className="mx-4 mb-3 sm:mx-5">
            <button type="button" onClick={() => setPayTab("instant")}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400">
              <Zap className="h-3.5 w-3.5" /> অটো পেমেন্টে ফিরে যান (তাৎক্ষণিক)
            </button>
          </div>
        )}


        {/* --- MANUAL --- */}
        {(!zpEnabled || payTab === "manual") && (
          <form onSubmit={submit} className="space-y-4 px-4 pb-5 sm:px-5">
            {/* Pay-to number */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">এই নাম্বারে Send Money করুন</div>
              <div className="mt-1 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="select-all break-all font-mono text-2xl font-extrabold tracking-wider">{payNumber}</div>
                  <div className="text-[10px] text-muted-foreground">{payment?.account_type || "Personal / Send Money"}{mode === "auto" ? " • অটো ভেরিফাই" : ""}</div>
                </div>
                <button onClick={copyNumber} type="button"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:opacity-90">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "কপি হয়েছে" : "কপি"}
                </button>
              </div>
            </div>

            {/* Method */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold">মাধ্যম</label>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {methods.map((m) => {
                  const active = method === m;
                  const meta = METHODS[m] ?? { bn: m, logo: "", ring: "ring-slate-500/40", bg: "bg-slate-500", short: "•" };
                  return (
                    <button key={m} type="button" onClick={() => setMethod(m)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition ${active ? `border-primary bg-primary/10 ring-2 ${meta.ring}` : "border-border bg-background hover:border-primary/50"}`}>
                      <MethodLogo meta={meta} />
                      <span className="truncate">{meta.bn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TrxID + phone */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">TrxID / রেফারেন্স</label>
                <input
                  required value={reference}
                  onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                  minLength={rule.min} maxLength={rule.max} placeholder={rule.hint}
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
                {formValid ? "রিচার্জ করুন" : "ফর্ম পূরণ করুন"}
              </button>
            )}

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {autoEligible ? "অটো ভেরিফাইতে সাথে সাথেই ব্যালেন্স যুক্ত হয়" : "সাধারণত ৫–৩০ মিনিটে অনুমোদন"}
            </div>
          </form>
        )}
      </section>


      {/* History (collapsed by default) */}
      <div className="rounded-2xl border border-border bg-card shadow-card">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold"
        >
          <span className="inline-flex items-center gap-1.5"><History className="h-3.5 w-3.5" /> আবেদন ও লেনদেন</span>
          <span className="text-muted-foreground">{showHistory ? "লুকান ▲" : "দেখুন ▼"}</span>
        </button>
        <div
          className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out ${showHistory ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
        >
          <div className="min-h-0 overflow-hidden">
        <>
        <div className="flex items-center gap-1 border-t border-border p-1">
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
        </>
          </div>
        </div>
      </div>
    </div>
  );
}

function RechargeDetailModal({ req, onClose }: { req: RechargeRequest; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  const statusUI =
    req.status === "approved"
      ? { icon: <CheckCircle2 className="h-6 w-6" />, label: "অনুমোদিত", cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40" }
      : req.status === "rejected"
      ? { icon: <XCircle className="h-6 w-6" />, label: "প্রত্যাখ্যাত", cls: "bg-destructive/15 text-destructive border-destructive/40" }
      : { icon: <Clock className="h-6 w-6 animate-pulse" />, label: "অপেক্ষমাণ", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40" };

  const row = (k: string, v: React.ReactNode) => (
    <div className="flex items-start justify-between gap-3 border-b border-border/50 py-2 text-xs last:border-0">
      <span className="text-muted-foreground">{k}</span>
      <span className="max-w-[60%] break-all text-right font-semibold">{v}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border border-border bg-card p-4 shadow-lg animate-scale-in sm:rounded-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold">রিচার্জ আবেদনের বিস্তারিত</h3>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-muted" aria-label="বন্ধ করুন">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={`mb-3 flex items-center gap-3 rounded-xl border p-3 ${statusUI.cls}`}>
          {statusUI.icon}
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase opacity-75">স্ট্যাটাস</div>
            <div className="text-base font-bold">{statusUI.label}</div>
          </div>
          <div className="ml-auto text-right">
            <div className="text-[10px] font-semibold uppercase opacity-75">পরিমাণ</div>
            <div className="text-lg font-extrabold">৳{(Number(req.amount) || 0).toFixed(2).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d])}</div>
          </div>
        </div>

        <div>
          {row("মাধ্যম", bnMethod(req.method))}
          {row("TrxID / রেফারেন্স", <span className="font-mono">{req.reference}</span>)}
          {row("প্রেরকের নাম্বার", <span className="font-mono">{req.sender_msisdn ?? "—"}</span>)}
          {row("আবেদনের সময়", formatBnDateTime(req.created_at))}
          {req.reviewed_at ? row("রিভিউ সময়", formatBnDateTime(req.reviewed_at as string)) : null}
          {req.admin_notes && row("এডমিন নোট", <span className="text-destructive">{req.admin_notes}</span>)}
          {row("রিকোয়েস্ট আইডি", <span className="font-mono text-[10px]">{req.id}</span>)}
        </div>

        <button
          onClick={onClose}
          className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:opacity-90"
        >
          বন্ধ করুন
        </button>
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

function StepHeader({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-sm">
        {"০১২৩৪৫৬৭৮৯"[n]}
      </span>
      <div className="min-w-0">
        <h2 className="text-lg font-extrabold leading-tight text-primary sm:text-xl">{title}</h2>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
