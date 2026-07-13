import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// ZiniPay verify endpoint — re-fetch the payment status server-side
// before approving, so the webhook cannot be spoofed by a random POST.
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
      body?.transaction_id ?? body?.data?.transaction_id ?? body?.trxId ?? body?.transactionId;
    const ok = res.ok && typeof status === "string" &&
      ["COMPLETED", "SUCCESS", "PAID", "VERIFIED", "APPROVED"].includes(status.toUpperCase());
    return { ok, amount, trxId, raw: body };
  } catch (e: any) {
    console.error("[zinipay:webhook] verify error", e?.message);
    return { ok: false as const, amount: 0, trxId: undefined, raw: null };
  }
}

export const Route = createFileRoute("/api/public/hooks/zinipay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Try live → test → fallback until one verifies (webhook payload
        // does not tell us which mode created the invoice)
        const candidates = [
          process.env.ZINIPAY_API_KEY_LIVE,
          process.env.ZINIPAY_API_KEY_TEST,
          process.env.ZINIPAY_API_KEY,
        ].filter((v): v is string => !!v);
        if (candidates.length === 0) {
          return new Response(JSON.stringify({ error: "no zinipay key configured" }), {
            status: 500, headers: { "Content-Type": "application/json" },
          });
        }

        let body: any = null;
        try { body = await request.json(); } catch { /* */ }
        console.log("[zinipay:webhook] payload", JSON.stringify(body ?? {}).slice(0, 500));

        const invoiceId: string | undefined =
          body?.invoice_id ?? body?.invoiceId ?? body?.data?.invoice_id ?? body?.data?.invoiceId;
        if (!invoiceId) {
          return new Response(JSON.stringify({ error: "missing invoice_id" }), {
            status: 400, headers: { "Content-Type": "application/json" },
          });
        }

        // Re-verify with ZiniPay before touching the wallet — try each key
        let verified: Awaited<ReturnType<typeof verifyWithZiniPay>> | null = null;
        for (const key of candidates) {
          const r = await verifyWithZiniPay(invoiceId, key);
          if (r.ok) { verified = r; break; }
          verified = r;
        }
        if (!verified?.ok) {
          return new Response(JSON.stringify({ error: "not verified", raw: verified?.raw }), {
            status: 400, headers: { "Content-Type": "application/json" },
          });
        }

        const admin = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!,
          { auth: { persistSession: false, autoRefreshToken: false } }
        );

        // ZiniPay's invoice_id is stored in `reference` at create time
        const { data: existing } = await admin
          .from("recharge_requests")
          .select("id, status")
          .eq("reference", invoiceId)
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
      },
    },
  },
});
