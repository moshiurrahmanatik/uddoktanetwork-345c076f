import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Upload, Copy, Check,
  History, CheckCircle2, XCircle, Clock, Gift, Smartphone, Zap, ShieldCheck,
  Sparkles, Info,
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
import { QrUploadBridge } from "@/components/QrUploadBridge";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/recharge")({
  head: () => ({ meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা নেটওয়ার্ক" }] }),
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
  const [screenshot, setScreenshot] = useState<{ url: string; path: string } | null>(null);
  const verifyPaymon = useServerFn(verifyPaymonRecharge);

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
    if (!/^01[0-9]{9}$/.test(senderPhone)) {
      toast.error("যে নাম্বার থেকে টাকা পাঠিয়েছেন সেটা দিন (01XXXXXXXXX)");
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
      const created = await createRechargeRequest({
        user_id: user.id,
        amount: amt,
        method,
        reference: parsed.data,
        screenshot_url: screenshot?.path ?? null,
        sender_msisdn: senderPhone,
      });
      // Fire-and-forget admin alert
      sendAdminAlert({ data: {
        kind: "recharge",
        title: "নতুন রিচার্জ আবেদন",
        body: `পরিমাণ: ৳${amt}\nমাধ্যম: ${method}\nপ্রেরকের নাম্বার: ${senderPhone}\nTrxID: ${parsed.data}\nইউজার: ${user.email ?? user.id}`,
        link: "/admin",
        entityId: (created as any)?.id ?? null,
      }}).catch(() => {});
      toast.success("রিচার্জ আবেদন জমা হয়েছে — সুপার এডমিন রিভিউ করবেন");
      setReference("");
      setScreenshot(null);
      const updated = await listMyRecharges(user.id);
      setHistory(updated as any);
    } catch (err: any) {
      toast.error(err?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const autoVerify = async () => {
    if (!user) return;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < MIN_RECHARGE) {
      toast.error(`কমপক্ষে ${MIN_RECHARGE} টাকা রিচার্জ করতে হবে`);
      return;
    }
    if (!reference.trim()) {
      toast.error("ট্রানজেকশন আইডি দিন");
      return;
    }
    if (!/^01[0-9]{9}$/.test(senderPhone)) {
      toast.error("যে নাম্বার থেকে পাঠিয়েছেন সেটা দিন (১১ ডিজিট, 01 দিয়ে শুরু)");
      return;
    }
    const rule = REF_RULES[method] ?? REF_RULES.bKash;
    const parsed = z.string().trim().toUpperCase()
      .min(rule.min).max(rule.max).regex(rule.pattern).safeParse(reference);
    if (!parsed.success) {
      toast.error(`অবৈধ ফরম্যাট — ${rule.hint}`);
      return;
    }
    setAutoVerifying(true);
    try {
      const res = await verifyPaymon({
        data: {
          amount: amt,
          method,
          reference: parsed.data,
          senderMsisdn: senderPhone,
          screenshot_path: screenshot?.path ?? null,
        },
      });
      if (res.verified) {
        toast.success(`✅ পেমেন্ট ভেরিফাইড! নতুন ব্যালেন্স: ৳${res.new_balance ?? "—"}`);
        setReference(""); setSenderPhone(""); setScreenshot(null);
        await Promise.all([
          refreshWallet(),
          listMyRecharges(user.id).then(setHistory as any),
          listMyTransactions(user.id, 50).then(setTxs as any),
        ]);
      } else {
        toast.error(`ভেরিফাই ব্যর্থ — ${res.error ?? "মিল পাওয়া যায়নি"}। ম্যানুয়াল রিভিউর জন্য পাঠানো হয়েছে।`);
        const updated = await listMyRecharges(user.id);
        setHistory(updated as any);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "ভেরিফাই করা যায়নি");
    } finally {
      setAutoVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>
      </div>

      {/* Hero balance card */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary via-primary/90 to-primary/70 p-4 text-primary-foreground shadow-glow sm:rounded-3xl sm:p-6 md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur sm:text-[11px]">
              <WalletIcon className="h-3.5 w-3.5" /> ওয়ালেট ব্যালেন্স
            </span>
            <div className="mt-3 break-all text-3xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
              {wLoading ? "—" : isAdmin ? "∞" : `৳${(balance as number).toFixed(2)}`}
            </div>
            {!isAdmin && (
              <p className="mt-2 text-[11px] opacity-90 sm:text-sm">
                দৈনিক ২ টাকা চার্জ • ব্যালেন্স ০ হলে অ্যাপ লক
                {wallet?.last_charged_on && <> • সর্বশেষ: {wallet.last_charged_on}</>}
              </p>
            )}
          </div>
          {!isAdmin && (
            <div className="shrink-0 rounded-2xl border border-white/30 bg-white/10 p-3 text-center backdrop-blur sm:p-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">আনুমানিক চলবে</div>
              <div className="text-xl font-bold sm:text-2xl">{Math.max(0, Math.floor((Number(balance) || 0) / 2))}</div>
              <div className="text-[10px] opacity-80">দিন</div>
            </div>
          )}
        </div>
      </div>

      {/* Mode banner */}
      {mode === "auto" && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">অটো পেমেন্ট চালু (bKash & Nagad)</div>
            <p className="text-xs text-emerald-700/90 dark:text-emerald-400/90">
              টাকা পাঠানোর পর TrxID ও আপনার নাম্বার দিয়ে <strong>"অটো ভেরিফাই"</strong> চাপুন — সাথে সাথেই ব্যালেন্স যুক্ত হবে (PayMon দ্বারা)।
            </p>
          </div>
        </div>
      )}

      {/* Payment instructions card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3 text-sm font-bold sm:px-5">
          <Smartphone className="h-4 w-4 text-primary" /> ১. পেমেন্ট পাঠান
        </div>
        <div className="p-4 sm:p-5">
          <p className="mb-3 text-xs text-muted-foreground sm:text-sm">
            যেকোনো মোবাইল ব্যাংকিং থেকে নিচের নাম্বারে <strong>Send Money</strong> করুন:
          </p>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-3 sm:p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:h-12 sm:w-12">
              <Smartphone className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">পেমেন্ট নাম্বার</div>
              <div className="select-all break-all text-xl font-extrabold tracking-wider sm:text-2xl md:text-3xl">{payNumber}</div>
              <div className="text-[11px] text-muted-foreground">{payment?.account_type || "Personal / Send Money"}</div>
            </div>
            <button
              onClick={copyNumber}
              type="button"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 sm:w-auto"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "কপি হয়েছে" : "কপি করুন"}
            </button>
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
      <form onSubmit={submit} className="overflow-hidden rounded-2xl border border-border bg-card shadow-card sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3 text-sm font-bold sm:px-5">
          <Upload className="h-4 w-4 text-primary" /> ২. আবেদন জমা দিন
        </div>
        <div className="space-y-4 p-4 sm:p-5">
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
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="number" min={MIN_RECHARGE} required
                value={amount} onChange={(e) => setAmount(e.target.value)}
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm font-semibold"
                placeholder={`কাস্টম পরিমাণ (কমপক্ষে ৳${MIN_RECHARGE})`}
              />
              <span className="shrink-0 rounded-xl bg-muted px-3 py-2.5 text-xs font-semibold text-muted-foreground">
                ≈ {Math.floor(Number(amount) / 2)} দিন
              </span>
            </div>
          </div>

          {/* Method picker */}
          <div>
            <label className="mb-2 block text-xs font-semibold">পেমেন্ট মাধ্যম</label>
            <div className="grid grid-cols-2 gap-2 xs:grid-cols-3 sm:grid-cols-5">
              {methods.map((m) => {
                const selected = method === m;
                const logo = METHOD_LOGOS[m] ?? { color: "bg-slate-500", label: "•" };
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`flex items-center justify-center gap-2 rounded-xl border-2 px-2 py-2.5 text-xs font-bold transition sm:px-3 sm:text-sm ${selected ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white sm:h-6 sm:w-6 sm:text-[11px] ${logo.color}`}>{logo.label}</span>
                    <span className="truncate">{m}</span>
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

          {/* Sender phone — always required now */}
          <div>
            <label className="mb-1 block text-xs font-semibold">
              যে নাম্বার থেকে টাকা পাঠিয়েছেন <span className="text-destructive">*</span>
            </label>
            <input
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              placeholder="01XXXXXXXXX"
              inputMode="numeric"
              required
              className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-mono tracking-wider"
            />
            <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Info className="h-3 w-3" /> এডমিন এই নাম্বার দিয়ে পেমেন্ট যাচাই করবেন
            </p>
          </div>

          {/* Payment screenshot (optional) — upload from phone via QR */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold">পেমেন্ট স্ক্রিনশট <span className="font-normal text-muted-foreground">(ঐচ্ছিক)</span></label>
              <QrUploadBridge
                purpose="payment_proof"
                label="ফোন থেকে আপলোড"
                onUploaded={(url, path) => setScreenshot({ url, path })}
                onCleared={() => setScreenshot(null)}
              />
            </div>
            {screenshot ? (
              <div className="flex items-start gap-3 rounded-xl border border-success/40 bg-success/5 p-3">
                <img src={screenshot.url} alt="screenshot" className="h-20 w-20 shrink-0 rounded-lg border border-border object-cover" />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-semibold text-success">স্ক্রিনশট যুক্ত হয়েছে</div>
                  <div className="mt-0.5 break-all text-[10px] text-muted-foreground">{screenshot.path}</div>
                  <button type="button" onClick={() => setScreenshot(null)} className="mt-1 text-[11px] font-semibold text-destructive hover:underline">সরান</button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-background/50 p-4 text-center text-xs text-muted-foreground hover:border-primary/50 hover:bg-primary/5">
                <Upload className="h-5 w-5 text-primary" />
                <span>কম্পিউটার থেকে ছবি বাছাই করুন</span>
                <span className="text-[10px]">অথবা উপরের "ফোন থেকে আপলোড" বোতাম চেপে QR স্ক্যান করুন</span>
                <input
                  type="file" accept="image/*" className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f || !user) return;
                    const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
                    const path = `${user.id}/recharge/${Date.now()}.${ext}`;
                    const { error } = await supabase.storage.from("mobile-uploads").upload(path, f, { contentType: f.type, upsert: true });
                    if (error) { toast.error(error.message); return; }
                    const { data: signed } = await supabase.storage.from("mobile-uploads").createSignedUrl(path, 3600);
                    if (signed?.signedUrl) setScreenshot({ url: signed.signedUrl, path });
                  }}
                />
              </label>
            )}
          </div>


          {autoEligible ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={autoVerify}
                disabled={autoVerifying || submitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-base font-bold text-white shadow-card hover:opacity-90 disabled:opacity-60"
              >
                {autoVerifying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                অটো ভেরিফাই ও তাৎক্ষণিক রিচার্জ
              </button>
              <button
                type="submit" disabled={submitting || autoVerifying}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                অথবা ম্যানুয়াল রিভিউর জন্য পাঠান
              </button>
            </div>
          ) : (
            <button
              type="submit" disabled={submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-primary/80 text-base font-bold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
              আবেদন জমা দিন
            </button>
          )}

          <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            {autoEligible ? "অটো ভেরিফাইতে সাথে সাথেই ব্যালেন্স যুক্ত হয়" : "সাধারণত ৫–৩০ মিনিটের মধ্যে অনুমোদন হয়"}
          </div>
        </div>
      </form>

      {/* Referral promo */}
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
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <History className="h-4 w-4" /> রিচার্জ আবেদনের ইতিহাস
        </h2>
        {history.length === 0 ? (
          <p className="text-xs text-muted-foreground">কোনো আবেদন নেই।</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-background p-3 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">৳ {h.amount} • {h.method}</div>
                  <div className="break-all text-[10px] text-muted-foreground">
                    {new Date(h.created_at).toLocaleString("bn-BD")} • Ref: {h.reference}
                    {h.sender_msisdn && <> • প্রেরক: <span className="font-mono">{h.sender_msisdn}</span></>}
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
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <History className="h-4 w-4" /> ব্যালেন্স লেনদেন
        </h2>
        {txs.length === 0 ? (
          <p className="text-xs text-muted-foreground">কোনো লেনদেন নেই।</p>
        ) : (
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[480px] text-left text-xs">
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
                    <td className="whitespace-nowrap px-2 py-1.5 text-muted-foreground">{new Date(t.created_at).toLocaleString("bn-BD")}</td>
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
