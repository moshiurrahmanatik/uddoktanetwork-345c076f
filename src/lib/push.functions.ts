import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Audience = { kind: "admin" } | { kind: "user"; userId: string } | { kind: "self" };
type PushInput = { audience: Audience; title: string; body: string; url?: string; tag?: string };

async function loadSubsFor(audience: Audience, callerUserId?: string) {
  const { loadAdminSubs, loadUserSubs } = await import("./push.server");
  if (audience.kind === "admin") return await loadAdminSubs();
  if (audience.kind === "user") return await loadUserSubs(audience.userId);
  if (audience.kind === "self" && callerUserId) return await loadUserSubs(callerUserId);
  return [];
}

/** Public trigger — used by client after user actions. Admin audience only. */
export const sendPushAlert = createServerFn({ method: "POST" })
  .inputValidator((d: PushInput) => {
    if (!d?.title || !d?.audience) throw new Error("invalid input");
    if (d.audience.kind !== "admin") throw new Error("only admin audience is public");
    return d;
  })
  .handler(async ({ data }) => {
    try {
      const { dispatchPush } = await import("./push.server");
      const subs = await loadSubsFor(data.audience);
      if (!subs.length) return { ok: false, reason: "no_subs" };
      const res = await dispatchPush(subs as any, { title: data.title, body: data.body, url: data.url, tag: data.tag });
      return { ok: true, sent: res.ok, failed: res.fail, total: res.total };
    } catch (e: any) {
      console.error("[push] fatal", e);
      return { ok: false, reason: e?.message ?? "error" };
    }
  });

/** Authenticated trigger for user-scoped push (recharge approved etc.) */
export const sendPushToUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; title: string; body: string; url?: string; tag?: string }) => {
    if (!d?.userId || !d?.title) throw new Error("invalid input");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role" as any, { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("forbidden");
    const { dispatchPush, loadUserSubs } = await import("./push.server");
    const subs = await loadUserSubs(data.userId);
    if (!subs.length) return { ok: false, reason: "no_subs" };
    const res = await dispatchPush(subs as any, { title: data.title, body: data.body, url: data.url, tag: data.tag });
    return { ok: true, sent: res.ok, failed: res.fail, total: res.total };
  });

/** Admin test — sends to current user's own devices */
export const sendPushTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { dispatchPush, loadUserSubs } = await import("./push.server");
    const subs = await loadUserSubs(context.userId);
    if (!subs.length) return { ok: false, reason: "no_subs" };
    const res = await dispatchPush(subs as any, {
      title: "টেস্ট নোটিফিকেশন ✅",
      body: "আপনার ডিভাইসে push নোটিফিকেশন কাজ করছে।",
      url: "/",
      tag: "push-test",
    });
    return { ok: true, sent: res.ok, failed: res.fail, total: res.total };
  });

/** Admin broadcast — sends push to all devices of a target audience */
export const sendPushBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { target: string; userId?: string | null; title: string; body?: string; url?: string; tag?: string }) => {
    if (!d?.target || !d?.title) throw new Error("invalid input");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role" as any, { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("forbidden");
    const { dispatchPush, loadTargetSubs } = await import("./push.server");
    const subs = await loadTargetSubs(data.target, data.userId ?? undefined);
    if (!subs.length) return { ok: true, sent: 0, failed: 0, total: 0, reason: "no_subs" };
    const res = await dispatchPush(subs as any, {
      title: data.title,
      body: data.body ?? "",
      url: data.url,
      tag: data.tag ?? "broadcast",
    });
    return { ok: true, sent: res.ok, failed: res.fail, total: res.total };
  });
