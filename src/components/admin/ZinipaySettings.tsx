import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2, Save, Zap, CheckCircle2, XCircle, ExternalLink, KeyRound, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  loadZinipayConfig, saveZinipayConfig, clearZinipayConfigCache,
  DEFAULT_ZINIPAY, type ZinipayConfig, type ZinipayMode,
} from "@/lib/use-zinipay-config";
import { getZinipayStatus } from "@/lib/zinipay-admin.functions";

type KeyStatus = { configured: boolean; hint: string | null };
type StatusResp = { test: KeyStatus; live: KeyStatus; fallback: KeyStatus };

export function ZinipaySettings() {
  const [cfg, setCfg] = useState<ZinipayConfig>(DEFAULT_ZINIPAY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<StatusResp | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const fetchStatus = useServerFn(getZinipayStatus);

  const loadStatus = async () => {
    setStatusLoading(true);
    try { setStatus(await fetchStatus()); }
    catch (e: any) { toast.error(e?.message ?? "কী স্ট্যাটাস আনা যায়নি"); }
    finally { setStatusLoading(false); }
  };

  useEffect(() => {
    loadZinipayConfig().then((c) => { setCfg(c); setLoading(false); });
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeKey = cfg.mode === "live" ? status?.live : status?.test;
  const activeKeyName = cfg.mode === "live" ? "ZINIPAY_API_KEY_LIVE" : "ZINIPAY_API_KEY_TEST";
  const canGoLive = !!status?.live?.configured || !!status?.fallback?.configured;

  const save = async () => {
    if (cfg.enabled && !activeKey?.configured && !status?.fallback?.configured) {
      toast.error(`${activeKeyName} সেট করা নেই — নিচের নির্দেশনা দেখুন`);
      return;
    }
    setSaving(true);
    try {
      await saveZinipayConfig(cfg);
      clearZinipayConfigCache();
      toast.success("ZiniPay সেটিংস সংরক্ষিত");
    } catch (e: any) {
      toast.error(e?.message ?? "সংরক্ষণে সমস্যা");
    } finally { setSaving(false); }
  };

  if (loading) return (
    <div className="flex items-center justify-center p-8">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
        <Zap className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold">ZiniPay অটোমেটিক পেমেন্ট</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                cfg.mode === "live"
                  ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40"
                  : "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/40"
              }`}
              aria-label={`বর্তমান মোড: ${cfg.mode}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${cfg.mode === "live" ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
              {cfg.mode === "live" ? "LIVE মোড" : "TEST মোড"}
            </span>
            {!cfg.enabled && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                বন্ধ
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            হোস্টেড চেকআউট — ইউজার সরাসরি ZiniPay-এ পে করে, webhook দিয়ে ব্যালেন্স অটো যোগ হয়।
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox" checked={cfg.enabled}
            onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-emerald-500"
          />
          <span className="text-xs font-semibold">{cfg.enabled ? "চালু" : "বন্ধ"}</span>
        </label>
      </div>

      {/* Mode */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold">এনভায়রনমেন্ট মোড</label>
        <div className="grid grid-cols-2 gap-2">
          {(["test", "live"] as ZinipayMode[]).map((m) => {
            const active = cfg.mode === m;
            return (
              <button
                key={m} type="button"
                onClick={() => setCfg({ ...cfg, mode: m })}
                disabled={m === "live" && !canGoLive}
                className={`rounded-lg border p-3 text-left transition ${active ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"} disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase">{m}</span>
                  {m === "test"
                    ? <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Sandbox</span>
                    : <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Production</span>}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {m === "test" ? "টেস্ট কী ব্যবহার — আসল টাকা কাটবে না।" : "লাইভ কী ব্যবহার — আসল টাকা কাটবে।"}
                </p>
              </button>
            );
          })}
        </div>
        {!canGoLive && (
          <p className="mt-1 text-[10px] text-amber-600">
            LIVE মোড ব্যবহার করতে আগে <code>ZINIPAY_API_KEY_LIVE</code> সেট করুন।
          </p>
        )}
      </div>

      {/* Site URL (must match ZiniPay brand domain) */}
      <Field label="সাইট URL (ZiniPay brand ডোমেইনের সাথে মিলতে হবে)">
        <input
          type="url"
          placeholder="https://uddoktanetwork.com"
          value={cfg.site_url}
          onChange={(e) => setCfg({ ...cfg, site_url: e.target.value })}
          className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
        />
        <p className="mt-1 text-[10px] text-muted-foreground">
          এই origin থেকে <code>redirect_url</code> ও <code>webhook_url</code> তৈরি হবে। খালি রাখলে preview/production ডোমেইন ব্যবহার হবে — যা ZiniPay reject করতে পারে।
        </p>
      </Field>

      {/* Min amount + merchant label */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="সর্বনিম্ন পরিমাণ (৳)">
          <input
            type="number" min={1}
            value={cfg.min_amount}
            onChange={(e) => setCfg({ ...cfg, min_amount: Number(e.target.value) || 0 })}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
          />
        </Field>
        <Field label="মার্চেন্ট লেবেল">
          <input
            value={cfg.merchant_label}
            onChange={(e) => setCfg({ ...cfg, merchant_label: e.target.value })}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
          />
        </Field>
      </div>

      {/* API key status */}
      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="h-4 w-4 text-primary" /> API কী স্ট্যাটাস
          </h3>
          <button
            type="button" onClick={loadStatus} disabled={statusLoading}
            aria-label="কী স্ট্যাটাস রিফ্রেশ করুন"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-semibold hover:bg-muted"
          >
            {statusLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            রিফ্রেশ
          </button>
        </div>
        <div className="space-y-2">
          <KeyRow name="ZINIPAY_API_KEY_TEST" s={status?.test} />
          <KeyRow name="ZINIPAY_API_KEY_LIVE" s={status?.live} />
          <KeyRow name="ZINIPAY_API_KEY (fallback)" s={status?.fallback} />
        </div>
        <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-[11px] text-muted-foreground">
          <p className="mb-1 font-semibold text-foreground">কীভাবে কী পরিবর্তন করবেন?</p>
          <ol className="list-decimal space-y-0.5 pl-4">
            <li>উপরের ডানদিকে <b>View Backend</b> → <b>Edge Function Secrets</b>-এ যান।</li>
            <li><code>ZINIPAY_API_KEY_TEST</code> / <code>ZINIPAY_API_KEY_LIVE</code> নামে key যোগ করুন / আপডেট করুন।</li>
            <li>সেভ করার পর উপরের <b>রিফ্রেশ</b> চাপুন।</li>
          </ol>
          <p className="mt-2">সিকিউরিটির কারণে কী-এর পূর্ণ মান কখনো দেখানো হয় না — শুধু প্রথম ৪ ও শেষ ২ অক্ষর।</p>
        </div>
      </div>

      {/* Webhook URL */}
      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <ExternalLink className="h-4 w-4 text-primary" /> Webhook URL
        </h3>
        <p className="mb-2 text-[11px] text-muted-foreground">
          ZiniPay ড্যাশবোর্ডে এই URL সেট করার দরকার নেই — প্রতি পেমেন্টে dynamic পাঠানো হচ্ছে। তবু ম্যানুয়াল রেফারেন্সের জন্য:
        </p>
        <code className="block break-all rounded-md bg-background p-2 text-[11px]">
          {typeof window !== "undefined" ? `${window.location.origin}/api/public/hooks/zinipay-webhook` : "/api/public/hooks/zinipay-webhook"}
        </code>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] text-muted-foreground">
          {cfg.updated_at ? `সর্বশেষ আপডেট: ${new Date(cfg.updated_at).toLocaleString("bn-BD")}` : "এখনো সেভ হয়নি"}
        </p>
        <button
          type="button" onClick={save} disabled={saving}
          aria-label="ZiniPay সেটিংস সংরক্ষণ করুন"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          সংরক্ষণ করুন
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold">{label}</label>
      {children}
    </div>
  );
}

function KeyRow({ name, s }: { name: string; s?: KeyStatus }) {
  const ok = !!s?.configured;
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-background p-2">
      <div className="min-w-0">
        <div className="font-mono text-[11px] font-semibold">{name}</div>
        <div className="text-[10px] text-muted-foreground">
          {s == null ? "লোড হচ্ছে…" : ok ? `সেট আছে • ${s.hint}` : "সেট করা নেই"}
        </div>
      </div>
      {s == null
        ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        : ok
          ? <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          : <XCircle className="h-5 w-5 text-destructive" />}
    </div>
  );
}
