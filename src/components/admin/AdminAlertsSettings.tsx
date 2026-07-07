import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send, Save, Bell, MessageCircle, Mail, ExternalLink, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_ADMIN_ALERTS, getAdminAlertsConfig, setAdminAlertsConfig,
  type AdminAlertConfig,
} from "@/lib/admin-alerts";
import { sendTestAdminAlert, registerTelegramWebhook } from "@/lib/admin-alerts.functions";
import { PushToggle } from "@/components/PushToggle";

export function AdminAlertsSettings() {
  const [cfg, setCfg] = useState<AdminAlertConfig>(DEFAULT_ADMIN_ALERTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [lastResult, setLastResult] = useState<Record<string, string> | null>(null);
  const runTest = useServerFn(sendTestAdminAlert);
  const registerWebhook = useServerFn(registerTelegramWebhook);
  const [registering, setRegistering] = useState(false);

  const onRegisterWebhook = async () => {
    if (!cfg.telegram.bot_token || !cfg.telegram.chat_id) {
      toast.error("আগে bot token ও chat id সেভ করুন");
      return;
    }
    setRegistering(true);
    try {
      await save();
      const origin = getPublicWebhookOrigin();
      const url = `${origin}/api/public/hooks/telegram-webhook`;
      await registerWebhook({ data: { webhookUrl: url } });
      toast.success("Telegram webhook সেট হয়েছে — এখন সরাসরি Telegram থেকে অনুমোদন/প্রত্যাখ্যান করা যাবে");
    } catch (e: any) {
      toast.error(e?.message ?? "সেট করা যায়নি");
    } finally {
      setRegistering(false);
    }
  };

  useEffect(() => {
    getAdminAlertsConfig()
      .then(setCfg)
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setAdminAlertsConfig(cfg);
      toast.success("সেটিংস সংরক্ষিত হয়েছে");
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  const test = async () => {
    setTesting(true);
    setLastResult(null);
    try {
      await save();
      const res = await runTest();
      if (res.ok) {
        setLastResult(res.results ?? {});
        toast.success("টেস্ট মেসেজ পাঠানো হয়েছে");
      } else {
        toast.error(`টেস্ট ব্যর্থ — ${res.reason}`);
      }
    } catch (e: any) { toast.error(e.message); }
    finally { setTesting(false); }
  };

  if (loading) return <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>;

  const Row = ({ k, v }: { k: string; v: string }) => (
    <div className="flex items-center gap-2 text-xs">
      {v === "ok" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <XCircle className="h-3.5 w-3.5 text-destructive" />}
      <span className="font-semibold capitalize">{k}:</span>
      <span className={v === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}>{v}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold"><Bell className="h-4 w-4" /> এডমিন অ্যালার্ট</h2>
          <p className="text-xs text-muted-foreground">নতুন আবেদন এলে সাথে সাথে Telegram / WhatsApp / Email / Push-এ নোটিফিকেশন যাবে।</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold">
          <input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />
          মাস্টার সুইচ
        </label>
      </div>

      {/* Push (browser/mobile) */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-2 flex items-center gap-2 font-semibold"><Bell className="h-4 w-4 text-primary" /> Push নোটিফিকেশন (এই ডিভাইস)</div>
        <p className="mb-3 text-[11px] text-muted-foreground">
          Enable করলে এই ব্রাউজার/ফোনে instant notification আসবে — অ্যাপ বন্ধ থাকলেও। iPhone-এ কাজ করতে হলে অ্যাপটি আগে "Add to Home Screen" করতে হবে।
        </p>
        <PushToggle />
      </div>

      {/* dummy so replacement below matches structure */}
      <div className="hidden">{null}</div>

      {/* Which events */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">কোন ঘটনায় অ্যালার্ট</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            { k: "recharge" as const, label: "রিচার্জ আবেদন" },
            { k: "signup" as const, label: "নতুন উদ্যোক্তা সাইনআপ" },
            { k: "storage_upgrade" as const, label: "স্টোরেজ আপগ্রেড" },
          ].map((x) => (
            <label key={x.k} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background p-2 text-sm">
              <input
                type="checkbox"
                checked={cfg.alert_on[x.k]}
                onChange={(e) => setCfg({ ...cfg, alert_on: { ...cfg.alert_on, [x.k]: e.target.checked } })}
              />
              {x.label}
            </label>
          ))}
        </div>
      </div>

      {/* Telegram */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold"><Send className="h-4 w-4 text-sky-500" /> Telegram</div>
          <input type="checkbox" checked={cfg.telegram.enabled}
            onChange={(e) => setCfg({ ...cfg, telegram: { ...cfg.telegram, enabled: e.target.checked } })} />
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">
          Telegram-এ <a className="text-primary underline" target="_blank" rel="noreferrer" href="https://t.me/BotFather">@BotFather</a> এ যান → <code>/newbot</code> → নাম দিন → bot token পাবেন।
          তারপর <a className="text-primary underline" target="_blank" rel="noreferrer" href="https://t.me/userinfobot">@userinfobot</a> এ গিয়ে আপনার Chat ID নিন। আপনার bot-কে অন্তত একবার <code>/start</code> মেসেজ পাঠান।
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input placeholder="Bot token (123:AAA...)" value={cfg.telegram.bot_token}
            onChange={(e) => setCfg({ ...cfg, telegram: { ...cfg.telegram, bot_token: e.target.value.trim() } })}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-mono" />
          <input placeholder="Chat ID (যেমন 123456789)" value={cfg.telegram.chat_id}
            onChange={(e) => setCfg({ ...cfg, telegram: { ...cfg.telegram, chat_id: e.target.value.trim() } })}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-mono" />
        </div>
        <div className="mt-3 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3">
          <div className="text-xs font-semibold">Telegram থেকে সরাসরি Approve / Reject</div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            একবার এই বাটনে ক্লিক করে webhook সেট করুন। এরপর প্রতিটি নতুন রিচার্জ, সাইনআপ, ও স্টোরেজ আপগ্রেড মেসেজে <b>✅ অনুমোদন</b> / <b>❌ প্রত্যাখ্যান</b> বাটন আসবে — ওয়েবসাইটে না গিয়েই Telegram থেকে decision নেওয়া যাবে।
          </p>
          <button
            onClick={onRegisterWebhook}
            disabled={registering}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {registering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Telegram webhook সেট করুন
          </button>
        </div>
      </div>

      {/* WhatsApp */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold"><MessageCircle className="h-4 w-4 text-emerald-500" /> WhatsApp (CallMeBot)</div>
          <input type="checkbox" checked={cfg.whatsapp.enabled}
            onChange={(e) => setCfg({ ...cfg, whatsapp: { ...cfg.whatsapp, enabled: e.target.checked } })} />
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">
          WhatsApp-এ <b>+34 644 51 95 23</b> নাম্বার সেভ করুন → এই নাম্বারে মেসেজ পাঠান: <code>I allow callmebot to send me messages to this number</code>।
          কিছুক্ষণ পর আপনার API key ফিরে আসবে। ফ্রি প্ল্যানে ~১৫ মেসেজ/ঘন্টা।{" "}
          <a className="text-primary underline" target="_blank" rel="noreferrer" href="https://www.callmebot.com/blog/free-api-whatsapp-messages/">গাইড <ExternalLink className="inline h-3 w-3" /></a>
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input placeholder="ফোন (কান্ট্রি কোড সহ, যেমন 8801XXXXXXXXX)" value={cfg.whatsapp.phone}
            onChange={(e) => setCfg({ ...cfg, whatsapp: { ...cfg.whatsapp, phone: e.target.value.trim() } })}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-mono" />
          <input placeholder="API key" value={cfg.whatsapp.apikey}
            onChange={(e) => setCfg({ ...cfg, whatsapp: { ...cfg.whatsapp, apikey: e.target.value.trim() } })}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-mono" />
        </div>
      </div>

      {/* Email */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold"><Mail className="h-4 w-4 text-orange-500" /> Email</div>
          <input type="checkbox" checked={cfg.email.enabled}
            onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, enabled: e.target.checked } })} />
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">
          Email কাজ করতে হলে সিস্টেম-এ ইমেইল ডোমেইন সেটআপ থাকতে হবে। ডোমেইন সেটআপ না থাকলে টেস্টে "email …" fail দেখাবে।
        </p>
        <input type="email" placeholder="admin@yourdomain.com" value={cfg.email.address}
          onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, address: e.target.value.trim() } })}
          className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button onClick={test} disabled={testing || saving}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} টেস্ট মেসেজ পাঠান
        </button>
        <button onClick={save} disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ
        </button>
      </div>

      {lastResult && (
        <div className="space-y-1 rounded-xl border border-border bg-muted/40 p-3">
          <div className="mb-1 text-[11px] font-bold uppercase text-muted-foreground">টেস্ট ফলাফল</div>
          {Object.entries(lastResult).length === 0
            ? <div className="text-xs text-muted-foreground">কোনো চ্যানেল enabled নেই।</div>
            : Object.entries(lastResult).map(([k, v]) => <Row key={k} k={k} v={v} />)}
        </div>
      )}
    </div>
  );
}

function getPublicWebhookOrigin() {
  const { protocol, host, origin } = window.location;
  if (host.startsWith("id-preview--")) {
    const [previewPrefix, ...rest] = host.split(".");
    const projectId = previewPrefix.replace("id-preview--", "");
    const suffix = rest.join(".");
    if (projectId && suffix) return `${protocol}//project--${projectId}-dev.${suffix}`;
  }
  if (host.startsWith("localhost") || host.endsWith(".lovable.app")) {
    return "https://uddoktanetwork.com";
  }
  return origin;
}
