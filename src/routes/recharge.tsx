import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Wallet as WalletIcon, ArrowLeft, Loader2, Upload, Copy, Check,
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
import { QrUploadBridge } from "@/components/QrUploadBridge";
import { supabase } from "@/integrations/supabase/client";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/recharge")({
  head: () => ({ meta: [{ title: "রিচার্জ ও ব্যালেন্স — উদ্যোক্তা নেটওয়ার্ক" }] }),
  component: RechargePage,
});

const REF_RULES: Record<string, { min: number; max: number; pattern: RegExp; hint: string }> = {
  bKash:  { min: 10, max: 10, pattern: /^[A-Z0-9]{10}$/,    hint: "১০ অক্ষরের bKash TrxID" },
  Nagad:  { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের Nagad TrxID" },
  Rocket: { min: 8,  max: 12, pattern: /^[A-Z0-9]{8,12}$/,  hint: "৮–১২ অক্ষরের Rocket TrxID" },
  Upay:   { min: 8,  max: 14, pattern: /^[A-Z0-9]{8,14}$/,  hint: "৮–১৪ অক্ষরের Upay TrxID" },
  "ব্যাংক": { min: 4, max: 30, pattern: /^[A-Z0-9\-\/]{4,30}$/, hint: "৪–৩০ অক্ষরের ব্যাংক রেফারেন্স" },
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
  const [tab, setTab] = useState<"requests" | "ledger">("requests");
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

  const validate = () => {
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < MIN_RECHARGE) {
      toast.error(`কমপক্ষে ৳${MIN_RECHARGE} রিচার্জ করতে হবে`); return null;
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
        screenshot_url: screenshot?.path ?? null, sender_msisdn: senderPhone,
      });
      sendAdminAlert({ data: {
        kind: "recharge", title: "নতুন রিচার্জ আবেদন",
        body: `৳${v.amt} • ${method} • ${senderPhone} • ${v.ref}`,
        link: "/admin",
      }}).catch(() => {});
      toast.success("আবেদন জমা হয়েছে — শীঘ্রই অনুমোদন হবে");
      setReference(""); setScreenshot(null);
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
        data: { amount: v.amt, method, reference: v.ref, senderMsisdn: senderPhone, screenshot_path: screenshot?.path ?? null },
      });
      if (res.verified) {
        toast.success(`✅ ভেরিফাইড! নতুন ব্যালেন্স: ৳${res.new_balance ?? "—"}`);
        setReference(""); setSenderPhone(""); setScreenshot(null);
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
            {wLoading ? "—" : isAdmin ? "∞" : `৳${(balance as number).toFixed(2)}`}
          </div>
          {!isAdmin && (
            <div className="mt-0.5 text-[11px] opacity-90">
              দৈনিক ৳২ • ≈ {Math.max(0, Math.floor((Number(balance) || 0) / 2))} দিন বাকি
            </div>
          )}
        </div>
        <Link to="/referral" className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold backdrop-blur hover:bg-white/25 sm:inline-flex">
          <Gift className="h-3.5 w-3.5" /> রেফার করুন
        </Link>
      </div>

      {/* Pay-to number */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">এই নাম্বারে Send Money করুন</div>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="select-all break-all font-mono text-2xl font-extrabold tracking-wider sm:text-3xl">{payNumber}</div>
            <div className="text-[11px] text-muted-foreground">{payment?.account_type || "Personal / Send Money"}{mode === "auto" ? " • অটো ভেরিফাই চালু" : ""}</div>
          </div>
          <button onClick={copyNumber} type="button"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "কপি" : "কপি"}
          </button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        {/* Amount */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">পরিমাণ (৳)</label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {QUICK_AMOUNTS.map((a) => {
              const selected = String(a) === amount;
              return (
                <button key={a} type="button" onClick={() => setAmount(String(a))}
                  className={`rounded-lg border px-2 py-2 text-sm font-semibold transition ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50"}`}>
                  ৳{a}
                </button>
              );
            })}
          </div>
          <input
            type="number" min={MIN_RECHARGE} required
            value={amount} onChange={(e) => setAmount(e.target.value)}
            className="mt-2 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold"
            placeholder={`কাস্টম (কমপক্ষে ৳${MIN_RECHARGE})`}
          />
        </div>

        {/* Method */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">মাধ্যম</label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {methods.map((m) => {
              const selected = method === m;
              const logo = METHOD_LOGOS[m] ?? { color: "bg-slate-500", label: "•" };
              return (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition ${selected ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${logo.color}`}>{logo.label}</span>
                  <span className="truncate">{m}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TrxID + sender in a compact grid */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">TrxID / রেফারেন্স</label>
            <input
              required
              value={reference}
              onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s+/g, ""))}
              minLength={REF_RULES[method]?.min ?? 8}
              maxLength={REF_RULES[method]?.max ?? 20}
              placeholder={REF_RULES[method]?.hint ?? "TrxID"}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm uppercase tracking-wider"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">প্রেরকের নাম্বার <span className="text-destructive">*</span></label>
            <input
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              placeholder="01XXXXXXXXX" inputMode="numeric" required
              className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm tracking-wider"
            />
          </div>
        </div>

        {/* Screenshot — collapsed */}
        <details className="rounded-lg border border-border bg-background/50">
          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground">
            📎 পেমেন্ট স্ক্রিনশট যুক্ত করুন <span className="font-normal">(ঐচ্ছিক)</span>
          </summary>
          <div className="border-t border-border p-3">
            <div className="mb-2 flex justify-end">
              <QrUploadBridge purpose="payment_proof" label="ফোন থেকে"
                onUploaded={(url, path) => setScreenshot({ url, path })}
                onCleared={() => setScreenshot(null)} />
            </div>
            {screenshot ? (
              <div className="flex items-start gap-3 rounded-lg border border-success/40 bg-success/5 p-2">
                <img src={screenshot.url} alt="" className="h-16 w-16 rounded-md border border-border object-cover" />
                <button type="button" onClick={() => setScreenshot(null)} className="text-[11px] font-semibold text-destructive hover:underline">সরান</button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background p-3 text-xs text-muted-foreground hover:border-primary/50">
                <Upload className="h-4 w-4 text-primary" /> ছবি বাছাই করুন
                <input type="file" accept="image/*" className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f || !user) return;
                    const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
                    const path = `${user.id}/recharge/${Date.now()}.${ext}`;
                    const { error } = await supabase.storage.from("mobile-uploads").upload(path, f, { contentType: f.type, upsert: true });
                    if (error) { toast.error(error.message); return; }
                    const { data: signed } = await supabase.storage.from("mobile-uploads").createSignedUrl(path, 3600);
                    if (signed?.signedUrl) setScreenshot({ url: signed.signedUrl, path });
                  }} />
              </label>
            )}
          </div>
        </details>

        {/* Submit */}
        {autoEligible ? (
          <div className="space-y-2">
            <button type="button" onClick={autoVerify} disabled={autoVerifying || submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-base font-bold text-white shadow-card hover:opacity-90 disabled:opacity-60">
              {autoVerifying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
              অটো ভেরিফাই ও তাৎক্ষণিক রিচার্জ
            </button>
            <button type="submit" disabled={submitting || autoVerifying}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-60">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} অথবা ম্যানুয়াল রিভিউতে পাঠান
            </button>
          </div>
        ) : (
          <button type="submit" disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60">
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            আবেদন জমা দিন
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
                      <div className="font-semibold">৳ {h.amount} • {h.method}</div>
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
                          {t.amount >= 0 ? "+" : ""}{t.amount}
                        </td>
                        <td className="px-2 py-1.5 text-right">{t.balance_after ?? "—"}</td>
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
