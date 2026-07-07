import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type AdminAlertConfig = {
  enabled?: boolean;
  telegram?: { enabled: boolean; bot_token: string; chat_id: string; webhook_secret?: string };
  whatsapp?: { enabled: boolean; phone: string; apikey: string };
  email?: { enabled: boolean; address: string };
  alert_on?: { recharge?: boolean; signup?: boolean; storage_upgrade?: boolean; feedback?: boolean; complaint?: boolean; login?: boolean; activity?: boolean };
};

export type AlertKind = "recharge" | "signup" | "storage_upgrade" | "feedback" | "complaint" | "login" | "activity" | "test";

export type AlertInput = {
  kind: AlertKind;
  title: string;
  body: string;
  link?: string | null;
  entityId?: string | null;
};

const PUBLIC_HOST = "https://uddoktanetwork.com";

export async function loadAdminAlertsConfig(): Promise<AdminAlertConfig | null> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "admin_alerts")
    .maybeSingle();
  return ((data as any)?.value as AdminAlertConfig) ?? null;
}

async function sendTelegram(bot_token: string, chat_id: string, text: string, replyMarkup?: unknown) {
  const url = `https://api.telegram.org/bot${encodeURIComponent(bot_token)}/sendMessage`;
  const body: Record<string, unknown> = { chat_id, text, parse_mode: "HTML", disable_web_page_preview: true };
  if (replyMarkup) body.reply_markup = replyMarkup;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const t = await res.text();
  if (!res.ok) throw new Error(`telegram ${res.status}: ${t.slice(0, 200)}`);
}

async function sendCallMeBot(phone: string, apikey: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(digits)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apikey)}`;
  const res = await fetch(url, { method: "GET" });
  const t = await res.text();
  if (!res.ok || /error|invalid|not authorized|apikey/i.test(t)) {
    throw new Error(`callmebot ${res.status}: ${t.slice(0, 200)}`);
  }
}

async function sendEmail(address: string, subject: string, body: string) {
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

export async function dispatchAdminAlert(cfg: AdminAlertConfig, input: AlertInput) {
  const results: Record<string, string> = {};
  const link = input.link ? (input.link.startsWith("http") ? input.link : `${PUBLIC_HOST}${input.link}`) : PUBLIC_HOST + "/admin";
  const plain = `🔔 ${input.title}\n\n${input.body}\n\n→ ${link}`;
  const html = `<b>🔔 ${input.title}</b>\n\n${input.body}\n\n<a href="${link}">এডমিন প্যানেল খুলুন</a>`;

  const jobs: Promise<void>[] = [];

  // Build inline keyboard for approvable kinds so admin can act from Telegram directly
  const approvable = (["recharge", "signup", "storage_upgrade"] as const).includes(input.kind as any);
  const replyMarkup = approvable && input.entityId
    ? {
        inline_keyboard: [[
          { text: "✅ অনুমোদন", callback_data: `${input.kind}:approve:${input.entityId}` },
          { text: "❌ প্রত্যাখ্যান", callback_data: `${input.kind}:reject:${input.entityId}` },
        ]],
      }
    : undefined;

  if (cfg.telegram?.enabled && cfg.telegram.bot_token && cfg.telegram.chat_id) {
    jobs.push(
      sendTelegram(cfg.telegram.bot_token, cfg.telegram.chat_id, html, replyMarkup)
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

  // Push notification to all admin subscribers (always on if any subs exist)
  jobs.push(
    (async () => {
      const { loadAdminSubs, dispatchPush } = await import("./push.server");
      const subs = await loadAdminSubs();
      if (!subs.length) { results.push = "no_subs"; return; }
      const r = await dispatchPush(subs as any, { title: input.title, body: input.body, url: link, tag: input.kind });
      results.push = `sent ${r.ok}/${r.total}`;
    })().catch((e) => { results.push = `fail: ${e.message}`; console.error("[admin-alert] push", e); }),
  );

  await Promise.all(jobs);
  return results;
}
