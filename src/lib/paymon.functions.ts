import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type VerifyInput = {
  amount: number;
  method: string;
  reference: string;
  senderMsisdn: string;
  screenshot_path?: string | null;
};

export const verifyPaymonRecharge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: VerifyInput) => {
    if (!d || typeof d !== "object") throw new Error("invalid input");
    if (!(d.amount > 0)) throw new Error("invalid amount");
    if (!d.reference) throw new Error("missing reference");
    if (!/^01[0-9]{9}$/.test(d.senderMsisdn || "")) throw new Error("invalid phone (must be 11 digits, starts with 01)");
    return d;
  })
  .handler(async ({ data, context }) => {
    const apiKey = process.env.PAYMON_API_KEY;
    if (!apiKey) {
      return { verified: false, error: "PAYMON_API_KEY not configured on server", status: 0 };
    }

    // 1. Create pending recharge request (RLS: user can insert own)
    const { data: req, error: insErr } = await context.supabase
      .from("recharge_requests")
      .insert({
        user_id: context.userId,
        amount: data.amount,
        method: data.method,
        reference: data.reference,
        screenshot_url: data.screenshot_path ?? null,
      })
      .select("id")
      .single();
    if (insErr || !req) {
      return { verified: false, error: insErr?.message ?? "failed to create request", status: 0 };
    }

    // 2. Call PayMon verify
    const payload = {
      amountBdt: data.amount.toFixed(2),
      providerTrxId: data.reference,
      senderMsisdn: data.senderMsisdn,
    };
    console.log("[paymon] verify request", payload);

    let res: Response;
    try {
      res = await fetch("https://mobile.bdx.kg/v1/transactions/verify", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    } catch (e: any) {
      console.error("[paymon] network error", e);
      return { verified: false, request_id: req.id, error: `network: ${e?.message}`, status: 0 };
    }

    const bodyText = await res.text();
    let body: any = null;
    try { body = JSON.parse(bodyText); } catch { /* ignore */ }
    console.log("[paymon] verify response", res.status, bodyText.slice(0, 500));

    // 201 = newly verified; 409 = already verified previously (still valid)
    if (res.status === 201 || res.status === 409) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: appr, error: apprErr } = await supabaseAdmin.rpc("auto_approve_recharge" as any, {
        _request_id: req.id,
        _verification_ref: body?.verificationRef ?? body?.transactionId ?? null,
      });
      if (apprErr) {
        return { verified: false, request_id: req.id, error: apprErr.message, status: res.status };
      }
      return {
        verified: true,
        request_id: req.id,
        status: res.status,
        already: res.status === 409,
        new_balance: (appr as any)?.new_balance,
      };
    }

    // Not verified — surface exact PayMon reason so user can fix it
    const reason = body?.message || body?.error || bodyText || `HTTP ${res.status}`;
    let hint = "";
    if (res.status === 401) hint = " (API key ভুল বা expired — সুপার এডমিনকে জানান)";
    else if (res.status === 404) hint = " (SMS পাওয়া যায়নি — TrxID / টাকা / প্রেরকের নাম্বার SMS-এর সাথে হুবহু মিলতে হবে; PayMon অ্যাপে SMS পৌঁছেছে কিনা দেখুন)";
    else if (res.status === 400) hint = " (ইনপুট ভুল)";
    return {
      verified: false,
      request_id: req.id,
      status: res.status,
      error: `${reason}${hint}`,
    };
  });
