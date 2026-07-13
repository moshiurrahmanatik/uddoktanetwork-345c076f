import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type CreateInput = {
  amount: number;
  redirectUrl?: string;
};

// ZiniPay hosted-checkout create endpoint.
// Docs: https://zinipay.com — POST /v1/payment/create with header `zini-api-key`.
const ZINIPAY_CREATE_URL = "https://api.zinipay.com/v1/payment/create";

export const createZinipayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: CreateInput) => {
    if (!d || typeof d !== "object") throw new Error("invalid input");
    if (!(d.amount > 0)) throw new Error("invalid amount");
    if (d.amount < 10) throw new Error("কমপক্ষে ৳১০ রিচার্জ করতে হবে");
    return d;
  })
  .handler(async ({ data, context }) => {
    // Load config from app_settings (admin-controlled, no code change needed)
    const { data: cfgRow } = await context.supabase
      .from("app_settings")
      .select("value")
      .eq("key", "zinipay_config")
      .maybeSingle();
    const cfg = (cfgRow?.value ?? {}) as {
      enabled?: boolean;
      mode?: "test" | "live";
      min_amount?: number;
      site_url?: string;
    };
    if (cfg.enabled === false) {
      return { ok: false as const, error: "অটো পেমেন্ট বর্তমানে বন্ধ আছে" };
    }
    if (typeof cfg.min_amount === "number" && data.amount < cfg.min_amount) {
      return { ok: false as const, error: `কমপক্ষে ৳${cfg.min_amount} দিন` };
    }

    // Pick key by mode with graceful fallback to the single ZINIPAY_API_KEY
    const mode: "test" | "live" = cfg.mode === "live" ? "live" : "test";
    const keyName = mode === "live" ? "ZINIPAY_API_KEY_LIVE" : "ZINIPAY_API_KEY_TEST";
    const apiKey =
      process.env[keyName] ?? process.env.ZINIPAY_API_KEY ?? undefined;
    if (!apiKey) {
      return {
        ok: false as const,
        error: `${keyName} সেট করা নেই — এডমিন সেটিংসে যান`,
      };
    }

    // 1) Create pending recharge_request row (RLS: user inserts own)
    const { data: req, error: insErr } = await context.supabase
      .from("recharge_requests")
      .insert({
        user_id: context.userId,
        amount: data.amount,
        method: "অটো পেমেন্ট",
        reference: `zp-pending-${Date.now()}`,
      })
      .select("id")
      .single();
    if (insErr || !req) {
      return { ok: false as const, error: insErr?.message ?? "failed to create request" };
    }
    const requestId: string = req.id;

    // 2) Build absolute URLs. ZiniPay REQUIRES redirect_url domain to match
    //    the brand's registered website domain — otherwise it returns
    //    "Invalid request data". So site_url MUST be configured in admin.
    const configuredOrigin = (() => {
      const raw = (cfg.site_url ?? "").trim();
      if (!raw) return null;
      try {
        const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
        // ZiniPay brand domain check is strict on host — strip "www." so a
        // brand registered as "uddoktanetwork.com" matches redirects too.
        u.hostname = u.hostname.replace(/^www\./i, "");
        return `${u.protocol}//${u.hostname}`;
      } catch { return null; }
    })();
    if (!configuredOrigin) {
      return {
        ok: false as const,
        request_id: requestId,
        error: "পেমেন্ট সাইট URL সেট নেই — এডমিন সেটিংসে আপনার ডোমেইন (যেমন https://uddoktanetwork.com) দিন",
      };
    }
    const origin = configuredOrigin;

    // ZiniPay's create response does NOT return invoice_id — only payment_url.
    // The webhook only receives { invoice_id, status }, with no metadata.
    // So we embed our request_id as a ?ref= query param on both webhook_url
    // and redirect_url; the webhook reads ref from its own URL to map back.
    const webhookUrl = `${origin}/api/public/hooks/zinipay-webhook?ref=${requestId}`;
    const baseRedirect = data.redirectUrl?.startsWith("http")
      ? data.redirectUrl
      : `${origin}/recharge`;
    const redirectSep = baseRedirect.includes("?") ? "&" : "?";
    const redirectUrl = `${baseRedirect}${redirectSep}zp=success&ref=${requestId}`;

    // 3) Customer fields (all optional per docs; sensible defaults)
    const cusEmail = context.claims?.email ?? "user@uddoktanetwork.com";
    const cusName = (context.claims as any)?.user_metadata?.full_name ?? "Uddokta User";

    // Docs: POST /v1/payment/create — snake_case, amount is a number,
    // redirect_url is required, metadata ≤ 1KB.
    const payload = {
      cus_name: cusName,
      cus_email: cusEmail,
      amount: Number(data.amount),
      redirect_url: redirectUrl,
      cancel_url: `${baseRedirect}${redirectSep}zp=cancel&ref=${requestId}`,
      webhook_url: webhookUrl,
      metadata: { request_id: requestId, user_id: context.userId },
    };
    console.log("[zinipay] create request", { requestId, amount: payload.amount, origin });

    const markFailed = async (reason: string) => {
      await context.supabase
        .from("recharge_requests")
        .update({
          status: "rejected",
          admin_notes: `অটো পেমেন্ট ব্যর্থ: ${reason}`.slice(0, 500),
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .eq("status", "pending");
    };

    let res: Response;
    try {
      res = await fetch(ZINIPAY_CREATE_URL, {
        method: "POST",
        headers: {
          "zini-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    } catch (e: any) {
      await markFailed(`network: ${e?.message}`);
      return { ok: false as const, request_id: requestId, error: `network: ${e?.message}` };
    }

    const text = await res.text();
    let body: any = null;
    try { body = JSON.parse(text); } catch { /* ignore */ }
    console.log("[zinipay] create response", res.status, text.slice(0, 400));

    const payUrl: string | undefined = body?.payment_url ?? body?.data?.payment_url;

    if (!res.ok || body?.status === false || !payUrl) {
      const details = body?.errors
        ? ` — ${typeof body.errors === "string" ? body.errors : JSON.stringify(body.errors)}`
        : "";
      const reason = (body?.message || body?.error || text || `HTTP ${res.status}`) + details;
      await markFailed(reason);
      return { ok: false as const, request_id: requestId, status: res.status, error: reason };
    }

    return { ok: true as const, request_id: requestId, payment_url: payUrl };

  });

// Cancel a pending auto-payment recharge. Owner-only, pending-only, auto-only.
export const cancelAutoPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { requestId: string }) => {
    if (!d?.requestId || typeof d.requestId !== "string") throw new Error("invalid request id");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error: selErr } = await context.supabase
      .from("recharge_requests")
      .select("id, status, method, user_id")
      .eq("id", data.requestId)
      .maybeSingle();
    if (selErr) return { ok: false as const, error: selErr.message };
    if (!row) return { ok: false as const, error: "রিকোয়েস্ট পাওয়া যায়নি" };
    if (row.user_id !== context.userId) return { ok: false as const, error: "অনুমতি নেই" };
    if (row.status !== "pending") {
      return { ok: false as const, error: `ইতিমধ্যে ${row.status} — বাতিল করা যাচ্ছে না` };
    }
    if (row.method !== "অটো পেমেন্ট") {
      return { ok: false as const, error: "শুধু অটো পেমেন্ট বাতিল করা যাবে" };
    }
    const { error: updErr } = await context.supabase
      .from("recharge_requests")
      .update({
        status: "rejected",
        admin_notes: "ইউজার কর্তৃক বাতিল",
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("user_id", context.userId)
      .eq("status", "pending");
    if (updErr) return { ok: false as const, error: updErr.message };
    return { ok: true as const };
  });

