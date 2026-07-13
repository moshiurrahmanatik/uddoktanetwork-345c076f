import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Docs: POST /v1/payment/verify — body { invoice_id }
// Response includes { invoice_id, transaction_id, amount, status }
// status ∈ PENDING | COMPLETED | FAILED
const ZINIPAY_VERIFY_URL = "https://api.zinipay.com/v1/payment/verify";

async function verifyWithZiniPay(invoiceId: string, apiKey: string) {
  try {
    const res = await fetch(ZINIPAY_VERIFY_URL, {
      method: "POST",
      headers: { "zini-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ invoice_id: invoiceId }),
    });
    const text = await res.text();
    let body: any = null;
    try { body = JSON.parse(text); } catch { /* */ }
    console.log("[zinipay:webhook] verify", invoiceId, res.status, text.slice(0, 400));
    const status: string | undefined =
      body?.status ?? body?.data?.status ?? body?.payment_status;
    const amount = Number(body?.amount ?? body?.data?.amount ?? 0);
    const trxId: string | undefined =
      body?.transaction_id ?? body?.data?.transaction_id;
    const ok = res.ok && typeof status === "string" &&
      status.toUpperCase() === "COMPLETED";
    return { ok, amount, trxId, raw: body };
  } catch (e: any) {
    console.error("[zinipay:webhook] verify error", e?.message);
    return { ok: false as const, amount: 0, trxId: undefined, raw: null };
  }
}

async function handle(request: Request) {
  const url = new URL(request.url);

  // Docs webhook payload:
  //   Body: { invoice_id, status: "true" }
  //   Query: ?invoice_id=...&status=true
  let body: any = null;
  try { body = await request.json(); } catch { /* */ }
  console.log("[zinipay:webhook]", request.method, url.pathname + url.search,
    "body:", JSON.stringify(body ?? {}).slice(0, 300));

  const invoiceId: string | undefined =
    body?.invoice_id ?? body?.invoiceId ??
    url.searchParams.get("invoice_id") ?? undefined;
  const rawStatus: string | undefined =
    body?.status ?? url.searchParams.get("status") ?? undefined;

  // ref = our recharge_requests.id (embedded in webhook_url at create time)
  const ref = url.searchParams.get("ref") ?? body?.metadata?.request_id;

  if (!invoiceId) {
    return new Response(JSON.stringify({ error: "missing invoice_id" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }
  if (!ref) {
    return new Response(JSON.stringify({ error: "missing ref" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }
  // ZiniPay marks failed callbacks with status != "true"
  if (rawStatus !== undefined && String(rawStatus).toLowerCase() !== "true") {
    return new Response(JSON.stringify({ ok: false, reason: "status not true" }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  }

  // Load admin-selected mode so verify uses the same key that created the invoice
  const admin = createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data: cfgRow } = await admin
    .from("app_settings").select("value").eq("key", "zinipay_config").maybeSingle();
  const mode: "test" | "live" =
    ((cfgRow?.value as any)?.mode === "live") ? "live" : "test";
  const primaryKeyName = mode === "live" ? "ZINIPAY_API_KEY_LIVE" : "ZINIPAY_API_KEY_TEST";
  const primaryKey = process.env[primaryKeyName] ?? process.env.ZINIPAY_API_KEY;
  if (!primaryKey) {
    return new Response(JSON.stringify({ error: `${primaryKeyName} not configured` }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }
  console.log("[zinipay:webhook] verifying with", mode, "mode key");

  const verified = await verifyWithZiniPay(invoiceId, primaryKey);
  if (!verified.ok) {
    return new Response(JSON.stringify({ error: "not verified", raw: verified.raw }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  const admin = createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data: existing } = await admin
    .from("recharge_requests")
    .select("id, status, amount")
    .eq("id", ref)
    .maybeSingle();
  if (!existing) {
    return new Response(JSON.stringify({ error: "request not found" }), {
      status: 404, headers: { "Content-Type": "application/json" },
    });
  }
  if (existing.status === "approved") {
    return new Response(JSON.stringify({ ok: true, already: true }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  }
  // Guard against amount tampering — verified amount must match our row
  if (verified.amount && Math.abs(verified.amount - Number(existing.amount)) > 0.01) {
    console.error("[zinipay:webhook] amount mismatch", verified.amount, existing.amount);
    return new Response(JSON.stringify({ error: "amount mismatch" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  // Persist ZiniPay invoice_id + trx_id in the reference for audit
  await admin
    .from("recharge_requests")
    .update({ reference: `zp:${invoiceId}:${verified.trxId ?? ""}` })
    .eq("id", existing.id);

  const { data: appr, error: apprErr } = await admin.rpc("auto_approve_recharge" as any, {
    _request_id: existing.id,
    _verification_ref: verified.trxId ?? invoiceId,
  });
  if (apprErr) {
    console.error("[zinipay:webhook] approve error", apprErr.message);
    return new Response(JSON.stringify({ error: apprErr.message }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true, approved: appr }), {
    status: 200, headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/public/hooks/zinipay-webhook")({
  server: {
    handlers: {
      // Docs say webhook can arrive as body or query — accept both methods
      POST: async ({ request }) => handle(request),
      GET: async ({ request }) => handle(request),
    },
  },
});
