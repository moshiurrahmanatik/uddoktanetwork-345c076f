import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminAlertConfig = {
  enabled?: boolean;
  telegram?: { enabled: boolean; bot_token: string; chat_id: string };
  whatsapp?: { enabled: boolean; phone: string; apikey: string };
  email?: { enabled: boolean; address: string };
  alert_on?: { recharge?: boolean; signup?: boolean; storage_upgrade?: boolean };
};

type AlertKind = "recharge" | "signup" | "storage_upgrade" | "test";

type AlertInput = {
  kind: AlertKind;
  title: string;
  body: string;
  link?: string | null;
};

const PUBLIC_HOST = "https://uddoktanetwork.com";

async function loadConfig(): Promise<AdminAlertConfig | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "admin_alerts")
    .maybeSingle();
  return ((data as any)?.value as AdminAlertConfig) ?? null;
}

async function sendTelegram(bot_token: string, chat_id: string, text: string) {
  const url = `https://api.telegram.org/bot${encodeURIComponent(bot_token)}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id, text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  const t = await res.text();
  if (!res.ok) throw new Error(`telegram ${res.status}: ${t.slice(0, 200)}`);
}

async function sendCallMeBot(phone: string, apikey: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(digits)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apikey)}`;
  const res = await fetch(url, { method: "GET" });
  const t = await res.text();
  // CallMeBot returns 200 with "Message queued" on success; anything else fails
  if (!res.ok || /error|invalid|not authorized|apikey/i.test(t)) {
    throw new Error(`callmebot ${res.status}: ${t.slice(0, 200)}`);
  }
}

async function sendEmail(address: string, subject: string, body: string) {
  // Enqueue via Lovable email queue if configured; fall back to skip silently
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("enqueue_email" as any, {
    queue_name: "transactional_emails",
    payload: {
      template_name: "admin-alert",
      recipient_email: address,
      subject,
      html: `<div style="font-family:Arial,sans-serif;padding:16px"><h2>${subject}</h2><pre style="white-space:pre-wrap;font-family:inherit">${body.replace(/</g, "&lt;")}</pre></div>`,
    },
  } as any);
  if (error) throw new Error(`email ${error.message}`);
}

async function dispatchAlert(cfg: AdminAlertConfig, input: AlertInput) {
  const results: Record<string, string> = {};
  const link = input.link ? (input.link.startsWith("http") ? input.link : `${PUBLIC_HOST}${input.link}`) : PUBLIC_HOST + "/admin";
  const plain = `🔔 ${input.title}\n\n${input.body}\n\n→ ${link}`;
  const html = `<b>🔔 ${input.title}</b>\n\n${input.body}\n\n<a href="${link}">এডমিন প্যানেল খুলুন</a>`;

  const jobs: Promise<void>[] = [];

  if (cfg.telegram?.enabled && cfg.telegram.bot_token && cfg.telegram.chat_id) {
    jobs.push(
      sendTelegram(cfg.telegram.bot_token, cfg.telegram.chat_id, html)
        .then(() => { results.telegram = "ok"; })
        .catch((e) => { results.telegram = `fail: ${e.message}`; console.error("[admin-alert] telegram", e); }),
    );
  }
  if (cfg.whatsapp?.enabled && cfg.whatsapp.phone && cfg.whatsapp.apikey) {
    jobs.push(
      sendCallMeBot(cfg.whatsapp.phone, cfg.whatsapp.apikey, plain)
        .then(() => { results.whatsapp = "ok"; })
        .catch((e) => { results.whatsapp = `fail: ${e.message}`; console.error("[admin-alert] whatsapp", e); }),
    );
  }
  if (cfg.email?.enabled && cfg.email.address) {
    jobs.push(
      sendEmail(cfg.email.address, input.title, `${input.body}\n\n${link}`)
        .then(() => { results.email = "ok"; })
        .catch((e) => { results.email = `fail: ${e.message}`; console.error("[admin-alert] email", e); }),
    );
  }

  await Promise.all(jobs);
  return results;
}

/** Called from client after a user action (recharge, signup, storage-upgrade). Public — no PII beyond title/body the caller crafts. */
export const sendAdminAlert = createServerFn({ method: "POST" })
  .inputValidator((d: AlertInput) => {
    if (!d || !d.kind || !d.title) throw new Error("invalid input");
    return d;
  })
  .handler(async ({ data }) => {
    try {
      const cfg = await loadConfig();
      if (!cfg || cfg.enabled === false) return { ok: false, reason: "disabled" };
      const gate = cfg.alert_on ?? {};
      if (data.kind !== "test") {
        const key = data.kind as keyof typeof gate;
        if (gate[key] === false) return { ok: false, reason: "kind_disabled" };
      }
      const results = await dispatchAlert(cfg, data);
      return { ok: true, results };
    } catch (e: any) {
      console.error("[admin-alert] fatal", e);
      return { ok: false, reason: e?.message ?? "error" };
    }
  });

/** Admin-only test button */
export const sendTestAdminAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role" as any, {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");
    const cfg = await loadConfig();
    if (!cfg) return { ok: false, reason: "not_configured" };
    const results = await dispatchAlert(cfg, {
      kind: "test",
      title: "টেস্ট নোটিফিকেশন ✅",
      body: "যদি এই মেসেজ পেয়ে থাকেন তাহলে আপনার এডমিন অ্যালার্ট চ্যানেল ঠিকমতো কাজ করছে।",
      link: "/admin",
    });
    return { ok: true, results };
  });
