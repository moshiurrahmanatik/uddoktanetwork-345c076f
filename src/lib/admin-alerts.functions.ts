import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type AlertKind = "recharge" | "signup" | "storage_upgrade" | "feedback" | "complaint" | "login" | "activity" | "test";

type AlertInput = {
  kind: AlertKind;
  title: string;
  body: string;
  link?: string | null;
  entityId?: string | null;
};

/** Called from client after a user action (recharge, signup, storage-upgrade). */
export const sendAdminAlert = createServerFn({ method: "POST" })
  .inputValidator((d: AlertInput) => {
    if (!d || !d.kind || !d.title) throw new Error("invalid input");
    return d;
  })
  .handler(async ({ data }) => {
    try {
      const { loadAdminAlertsConfig, dispatchAdminAlert } = await import("./admin-alerts.server");
      const cfg = await loadAdminAlertsConfig();
      if (!cfg || cfg.enabled === false) return { ok: false, reason: "disabled" };
      const gate = cfg.alert_on ?? {};
      if (data.kind !== "test") {
        const key = data.kind as keyof typeof gate;
        if (gate[key] === false) return { ok: false, reason: "kind_disabled" };
      }
      const results = await dispatchAdminAlert(cfg, data);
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
    const { loadAdminAlertsConfig, dispatchAdminAlert } = await import("./admin-alerts.server");
    const cfg = await loadAdminAlertsConfig();
    if (!cfg) return { ok: false, reason: "not_configured" };
    const results = await dispatchAdminAlert(cfg, {
      kind: "test",
      title: "টেস্ট নোটিফিকেশন ✅",
      body: "যদি এই মেসেজ পেয়ে থাকেন তাহলে আপনার এডমিন অ্যালার্ট চ্যানেল ঠিকমতো কাজ করছে।",
      link: "/admin",
    });
    return { ok: true, results };
  });

/** Admin registers the Telegram bot webhook so inline Approve/Reject buttons work */
export const registerTelegramWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { webhookUrl: string }) => {
    if (!d?.webhookUrl || !/^https:\/\//.test(d.webhookUrl)) throw new Error("valid https url required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role" as any, { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "admin_alerts")
      .maybeSingle();
    const cfg = ((row as any)?.value ?? {}) as any;
    const botToken = cfg?.telegram?.bot_token;
    if (!botToken) throw new Error("Telegram bot token সেট করা নেই");

    // Generate/keep a secret
    const secret = cfg?.telegram?.webhook_secret ?? crypto.randomUUID().replace(/-/g, "");
    const newCfg = { ...cfg, telegram: { ...(cfg.telegram ?? {}), webhook_secret: secret } };

    // Persist secret first
    await supabaseAdmin.from("app_settings").upsert({ key: "admin_alerts", value: newCfg } as any, { onConflict: "key" });

    // Call Telegram setWebhook
    const res = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: data.webhookUrl,
        secret_token: secret,
        allowed_updates: ["callback_query"],
        drop_pending_updates: true,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !(body as any)?.ok) throw new Error(`Telegram: ${(body as any)?.description ?? res.statusText}`);
    return { ok: true, secretSet: true };
  });
