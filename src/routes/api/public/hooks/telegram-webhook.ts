import { createFileRoute } from "@tanstack/react-router";

/**
 * Telegram bot webhook — handles inline "Approve / Reject" buttons on
 * admin alert messages. Register via the Admin Alerts settings once.
 *
 * Callback data format: "<kind>:<action>:<entityId>"
 *   kind:    "recharge" | "signup" | "storage_upgrade"
 *   action:  "approve"  | "reject"
 */
export const Route = createFileRoute("/api/public/hooks/telegram-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          // Load stored webhook secret + bot token from app_settings.admin_alerts
          const { data: settingsRow } = await supabaseAdmin
            .from("app_settings")
            .select("value")
            .eq("key", "admin_alerts")
            .maybeSingle();

          const cfg = ((settingsRow as any)?.value ?? {}) as {
            telegram?: { bot_token?: string; chat_id?: string; webhook_secret?: string };
          };
          const botToken = cfg.telegram?.bot_token;
          const expectedSecret = cfg.telegram?.webhook_secret;
          const adminChatId = String(cfg.telegram?.chat_id ?? "");

          if (!botToken || !expectedSecret) {
            return new Response("not configured", { status: 503 });
          }
          const gotSecret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
          if (gotSecret !== expectedSecret) {
            return new Response("unauthorized", { status: 401 });
          }

          const update = (await request.json().catch(() => null)) as any;
          const cb = update?.callback_query;
          if (!cb) return new Response("ok"); // ignore non-callback updates

          // Only accept callbacks from the configured admin chat
          const fromChatId = String(cb.message?.chat?.id ?? "");
          if (adminChatId && fromChatId !== adminChatId) {
            await answerCallback(botToken, cb.id, "অনুমোদিত না।", true);
            return new Response("ok");
          }

          const data = String(cb.data ?? "");
          const [kind, action, entityId] = data.split(":");
          if (!kind || !action || !entityId) {
            await answerCallback(botToken, cb.id, "ভুল ডাটা", true);
            return new Response("ok");
          }

          let resultText = "";
          try {
            if (kind === "recharge" && action === "approve") {
              const { error } = await supabaseAdmin.rpc("auto_approve_recharge" as any, {
                _request_id: entityId,
                _verification_ref: "Telegram approval",
              });
              if (error) throw error;
              resultText = "✅ রিচার্জ অনুমোদিত";
            } else if (kind === "recharge" && action === "reject") {
              const { error } = await supabaseAdmin
                .from("recharge_requests" as any)
                .update({
                  status: "rejected",
                  admin_notes: "Telegram থেকে প্রত্যাখ্যান",
                  reviewed_by: null,
                  reviewed_at: new Date().toISOString(),
                } as any)
                .eq("id", entityId)
                .eq("status", "pending");
              if (error) throw error;
              resultText = "❌ রিচার্জ প্রত্যাখ্যাত";
            } else if (kind === "storage_upgrade" && action === "approve") {
              await approveStorageFromTelegram(supabaseAdmin, entityId);
              resultText = "✅ স্টোরেজ আপগ্রেড অনুমোদিত";
            } else if (kind === "storage_upgrade" && action === "reject") {
              const { error } = await supabaseAdmin
                .from("storage_upgrade_requests" as any)
                .update({
                  status: "rejected",
                  admin_notes: "Telegram থেকে প্রত্যাখ্যান",
                  reviewed_by: null,
                  reviewed_at: new Date().toISOString(),
                } as any)
                .eq("id", entityId)
                .eq("status", "pending");
              if (error) throw error;
              resultText = "❌ স্টোরেজ আপগ্রেড প্রত্যাখ্যাত";
            } else if (kind === "signup" && (action === "approve" || action === "reject")) {
              const newStatus = action === "approve" ? "approved" : "rejected";
              const { error } = await supabaseAdmin
                .from("profiles")
                .update({
                  status: newStatus,
                  notes: action === "reject" ? "Telegram থেকে প্রত্যাখ্যান" : null,
                  reviewed_at: new Date().toISOString(),
                } as any)
                .eq("user_id", entityId);
              if (error) throw error;
              resultText = action === "approve" ? "✅ উদ্যোক্তা অনুমোদিত" : "❌ উদ্যোক্তা প্রত্যাখ্যাত";
            } else {
              resultText = "অজানা কমান্ড";
            }
            console.info("[telegram-webhook] action processed", { kind, action, entityId, resultText });
          } catch (e: any) {
            resultText = `⚠️ ব্যর্থ: ${String(e?.message ?? e).slice(0, 120)}`;
            console.error("[telegram-webhook] action failed", { kind, action, entityId, error: String(e?.message ?? e) });
          }

          // Answer the callback (removes loading spinner) + edit the message
          await answerCallback(botToken, cb.id, resultText, false);
          await editMessageMarkup(botToken, cb.message.chat.id, cb.message.message_id, cb.message.text, resultText);

          return new Response("ok");
        } catch (e: any) {
          console.error("[telegram-webhook]", e);
          return new Response("error", { status: 500 });
        }
      },
    },
  },
});

async function approveStorageFromTelegram(supabaseAdmin: any, requestId: string) {
  const { data: req, error: loadError } = await supabaseAdmin
    .from("storage_upgrade_requests")
    .select("id,user_id,requested_mb,status")
    .eq("id", requestId)
    .maybeSingle();
  if (loadError) throw loadError;
  if (!req) throw new Error("not found");
  if (req.status !== "pending") throw new Error(`already ${req.status}`);

  const approvedMb = Number(req.requested_mb);
  const now = new Date().toISOString();
  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({ storage_limit_mb: approvedMb })
    .eq("user_id", req.user_id);
  if (profileError) throw profileError;

  const { error: requestError } = await supabaseAdmin
    .from("storage_upgrade_requests")
    .update({
      status: "approved",
      approved_mb: approvedMb,
      admin_notes: "Telegram থেকে অনুমোদন",
      reviewed_by: null,
      reviewed_at: now,
    })
    .eq("id", requestId)
    .eq("status", "pending");
  if (requestError) throw requestError;
}

async function answerCallback(botToken: string, id: string, text: string, alert: boolean) {
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: id, text, show_alert: alert }),
    });
  } catch { /* ignore */ }
}

async function editMessageMarkup(botToken: string, chatId: number | string, messageId: number, originalText: string | undefined, footer: string) {
  try {
    const baseText = (originalText ?? "").slice(0, 3800);
    const newText = `${baseText}\n\n<b>${footer}</b>\n<i>${new Date().toLocaleString("bn-BD")}</i>`;
    await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text: newText,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: [] },
      }),
    });
  } catch { /* ignore */ }
}
