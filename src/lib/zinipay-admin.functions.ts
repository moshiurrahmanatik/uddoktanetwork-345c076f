import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Admin-only status of the ZiniPay secret env vars. Never returns the raw
// value — only presence + first 4 chars so admin can visually confirm.
export const getZinipayStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role" as any, {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("forbidden");

    const mask = (v: string | undefined) =>
      !v ? null : v.length <= 6 ? "•••" : `${v.slice(0, 4)}…${v.slice(-2)}`;

    const test = process.env.ZINIPAY_API_KEY_TEST;
    const live = process.env.ZINIPAY_API_KEY_LIVE;
    const fallback = process.env.ZINIPAY_API_KEY;

    return {
      test: { configured: !!test, hint: mask(test) },
      live: { configured: !!live, hint: mask(live) },
      fallback: { configured: !!fallback, hint: mask(fallback) },
    };
  });
