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
    if (d.amount < 60) throw new Error("কমপক্ষে ৳৬০ রিচার্জ করতে হবে");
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
      return { ok: false as const, error: "ZiniPay বর্তমানে বন্ধ আছে" };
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
        method: "ZiniPay",
        reference: `pending-${Date.now()}`,
      })
      .select("id")
      .single();
    if (insErr || !req) {
      return { ok: false as const, error: insErr?.message ?? "failed to create request" };
    }

    const invoiceId = req.id; // use our uuid as the invoiceId
    // Persist invoiceId as the reference so the webhook can find it
    await context.supabase
      .from("recharge_requests")
      .update({ reference: invoiceId })
      .eq("id", invoiceId);

    // 2) Build absolute URLs. Prefer admin-configured site_url so the
    //    redirect_url domain matches your registered ZiniPay brand
    //    (ZiniPay rejects mismatched domains).
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    const reqOrigin = new URL(request.url).origin;
    const configuredOrigin = (() => {
      const raw = (cfg.site_url ?? "").trim();
      if (!raw) return null;
      try { return new URL(raw).origin; } catch { return null; }
    })();
    const origin = configuredOrigin ?? reqOrigin;
    const webhookUrl = `${origin}/api/public/hooks/zinipay-webhook`;
    const redirectUrl = data.redirectUrl?.startsWith("http")
      ? data.redirectUrl
      : `${origin}/recharge?zp=success`;

    // 3) Fetch user email/phone for cus_* fields
    const cusEmail = context.claims?.email ?? "user@uddoktanetwork.com";
    const cusName = (context.claims as any)?.user_metadata?.full_name ?? "Uddokta User";

    // ZiniPay API field names are snake_case; amount is a number.
    // Note: ZiniPay does not accept a client-supplied invoice id — it
    // generates one and returns it. We pass our request_id via metadata
    // and read the generated invoice_id back from the response so the
    // webhook can map it to our row.
    const payload = {
      cus_name: cusName,
      cus_email: cusEmail,
      amount: Number(data.amount),
      redirect_url: redirectUrl,
      webhook_url: webhookUrl,
      metadata: { user_id: context.userId, request_id: invoiceId },
    };
    console.log("[zinipay] create request", { request_id: invoiceId, amount: payload.amount });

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
      return { ok: false as const, request_id: invoiceId, error: `network: ${e?.message}` };
    }

    const text = await res.text();
    let body: any = null;
    try { body = JSON.parse(text); } catch { /* ignore */ }
    console.log("[zinipay] create response", res.status, text.slice(0, 400));

    const payUrl: string | undefined =
      body?.payment_url ?? body?.data?.payment_url ?? body?.paymentUrl ?? body?.data?.paymentUrl;
    const zpInvoiceId: string | undefined =
      body?.invoice_id ?? body?.data?.invoice_id ?? body?.invoiceId ?? body?.data?.invoiceId;

    // Persist ZiniPay's invoice_id in reference so the webhook lookup works
    if (zpInvoiceId) {
      await context.supabase
        .from("recharge_requests")
        .update({ reference: zpInvoiceId })
        .eq("id", invoiceId);
    }

    if (!res.ok || !payUrl) {
      const reason = body?.message || body?.error || text || `HTTP ${res.status}`;
      return { ok: false as const, request_id: invoiceId, status: res.status, error: reason };
    }

    return { ok: true as const, request_id: invoiceId, payment_url: payUrl };
  });
