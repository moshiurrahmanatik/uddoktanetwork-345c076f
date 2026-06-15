import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

function getAdmin() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !key) throw new Response("Missing service role env", { status: 500 });
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function assertAdmin(supabase: ReturnType<typeof getAdmin>, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!data) throw new Response("Forbidden", { status: 403 });
}

// Get system overview (DB size, table counts, storage usage)
export const adminGetOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { data, error } = await (context.supabase as any).rpc("admin_get_overview");
    if (error) throw new Response(error.message, { status: 500 });
    return data as {
      db_size_bytes: number;
      tables: Array<{ table: string; rows: number; size_bytes: number }>;
      storage: Array<{ bucket: string; objects: number; size_bytes: number }>;
      generated_at: string;
    };
  });

// Get per-user summary
export const adminGetUserSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { data: result, error } = await (context.supabase as any).rpc("admin_get_user_summary", {
      _user_id: data.userId,
    });
    if (error) throw new Response(error.message, { status: 500 });
    return result as {
      user_id: string;
      email: string;
      last_sign_in_at: string | null;
      counts: Record<string, number>;
    };
  });

// Update arbitrary profile fields (admin only)
export const adminUpdateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      profileId: string;
      patch: Partial<{
        full_name: string;
        email: string;
        phone: string;
        address: string;
        notes: string;
        payment_method: string;
        payment_reference: string;
        status: "pending" | "approved" | "rejected" | "banned";
      }>;
    }) => input
  )
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { error } = await admin
      .from("profiles")
      .update({
        ...data.patch,
        reviewed_at: new Date().toISOString(),
        reviewed_by: context.userId,
      })
      .eq("id", data.profileId);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// Toggle admin role
export const adminSetRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: "admin" | "user"; grant: boolean }) => input)
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    if (data.grant) {
      const { error } = await admin
        .from("user_roles")
        .insert({ user_id: data.userId, role: data.role });
      if (error && !error.message.includes("duplicate")) {
        throw new Response(error.message, { status: 500 });
      }
    } else {
      const { error } = await admin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role);
      if (error) throw new Response(error.message, { status: 500 });
    }
    return { ok: true };
  });

// Send password recovery link (admin reset)
export const adminSendPasswordReset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; redirectTo?: string }) => input)
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { data: link, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: data.email,
      options: { redirectTo: data.redirectTo },
    });
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, action_link: link.properties?.action_link };
  });

// Generate magic link (impersonate)
export const adminGenerateMagicLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; redirectTo?: string }) => input)
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { data: link, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: data.email,
      options: { redirectTo: data.redirectTo },
    });
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, action_link: link.properties?.action_link };
  });

// Delete user account (cascades data via FK / RLS owned)
export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    if (data.userId === context.userId) {
      throw new Response("Cannot delete yourself", { status: 400 });
    }
    const { error } = await admin.auth.admin.deleteUser(data.userId);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// Generic table row list / update / delete (whitelisted tables)
const ALLOWED_TABLES = [
  "applications",
  "birth_records",
  "voter_records",
  "customers",
  "ledger_entries",
  "nid_scans",
  "uploads",
  "vgf_programs",
  "vgf_beneficiaries",
  "profiles",
  "feedback",
  "app_settings",
  "udc_staff",
  "audit_logs",
  "user_wallets",
  "wallet_transactions",
  "recharge_requests",
  "referrals",
  "tax_records",
  "custom_lists",
  "custom_list_members",
] as const;
type AllowedTable = (typeof ALLOWED_TABLES)[number];

export const adminListRows = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { table: AllowedTable; userId?: string; limit?: number; offset?: number; search?: string }) => {
      if (!ALLOWED_TABLES.includes(input.table)) throw new Error("Invalid table");
      return input;
    }
  )
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const limit = Math.min(data.limit ?? 50, 200);
    const offset = data.offset ?? 0;
    let q: any = admin.from(data.table as any).select("*", { count: "exact" });
    if (data.userId) {
      q = q.eq("user_id", data.userId);
    }
    q = q.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    const { data: rows, error, count } = await q;
    if (error) throw new Response(error.message, { status: 500 });
    return { rows: rows ?? [], count: count ?? 0 };
  });

export const adminUpdateRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { table: AllowedTable; id: string; patch: Record<string, unknown> }) => {
      if (!ALLOWED_TABLES.includes(input.table)) throw new Error("Invalid table");
      return input;
    }
  )
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { error } = await (admin.from(data.table) as any).update(data.patch).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const adminDeleteRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { table: AllowedTable; id: string }) => {
    if (!ALLOWED_TABLES.includes(input.table)) throw new Error("Invalid table");
    return input;
  })
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { error } = await (admin.from(data.table as any) as any).delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const ADMIN_TABLES = ALLOWED_TABLES;

// Create a row in any allowed table (admin sets user_id for ownership)
export const adminCreateRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { table: AllowedTable; values: Record<string, unknown>; ownerUserId?: string }) => {
      if (!ALLOWED_TABLES.includes(input.table)) throw new Error("Invalid table");
      return input;
    }
  )
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const payload: Record<string, unknown> = { ...data.values };
    if (data.ownerUserId && !("user_id" in payload)) payload.user_id = data.ownerUserId;
    const { data: row, error } = await (admin.from(data.table) as any).insert(payload).select().maybeSingle();
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, row };
  });

// Bulk delete rows
export const adminBulkDeleteRows = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { table: AllowedTable; ids: string[] }) => {
      if (!ALLOWED_TABLES.includes(input.table)) throw new Error("Invalid table");
      if (!Array.isArray(input.ids) || input.ids.length === 0) throw new Error("No ids");
      return input;
    }
  )
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { error } = await (admin.from(data.table) as any).delete().in("id", data.ids);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, deleted: data.ids.length };
  });

// Adjust wallet balance for any user (positive = credit, negative = debit)
export const adminAdjustWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; amount: number; note?: string }) => {
    if (!input.userId) throw new Error("userId required");
    if (typeof input.amount !== "number" || isNaN(input.amount)) throw new Error("amount required");
    return input;
  })
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    // Ensure wallet exists
    await (admin.from("user_wallets") as any)
      .upsert({ user_id: data.userId, balance: 0 }, { onConflict: "user_id", ignoreDuplicates: true });
    const { data: w, error: wErr } = await admin
      .from("user_wallets")
      .select("balance")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (wErr) throw new Response(wErr.message, { status: 500 });
    const newBal = Number(w?.balance ?? 0) + data.amount;
    const { error: uErr } = await admin
      .from("user_wallets")
      .update({ balance: newBal, updated_at: new Date().toISOString() })
      .eq("user_id", data.userId);
    if (uErr) throw new Response(uErr.message, { status: 500 });
    await (admin.from("wallet_transactions") as any).insert({
      user_id: data.userId,
      kind: data.amount >= 0 ? "admin_credit" : "admin_debit",
      amount: data.amount,
      balance_after: newBal,
      note: data.note ?? "এডমিন কর্তৃক সমন্বয়",
    });
    return { ok: true, balance: newBal };
  });

// Resolve user_ids -> profile labels (admin-only)
export const adminGetUserLabels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ids: string[] }) => {
    if (!Array.isArray(input.ids)) throw new Error("ids required");
    return { ids: Array.from(new Set(input.ids)).slice(0, 200) };
  })
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    if (data.ids.length === 0) return { map: {} as Record<string, { full_name: string | null; email: string | null; phone: string | null }> };
    const { data: rows, error } = await admin
      .from("profiles")
      .select("user_id, full_name, email, phone")
      .in("user_id", data.ids);
    if (error) throw new Response(error.message, { status: 500 });
    const map: Record<string, { full_name: string | null; email: string | null; phone: string | null }> = {};
    (rows ?? []).forEach((r: any) => {
      map[r.user_id] = { full_name: r.full_name, email: r.email, phone: r.phone };
    });
    return { map };
  });

// Global wallet overview — top users by balance + totals
export const adminWalletOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const { data: top, error: e1 } = await admin
      .from("user_wallets")
      .select("user_id, balance, last_charged_on, updated_at")
      .order("balance", { ascending: false })
      .limit(20);
    if (e1) throw new Response(e1.message, { status: 500 });
    const { data: agg, error: e2 } = await admin
      .from("user_wallets")
      .select("balance");
    if (e2) throw new Response(e2.message, { status: 500 });
    const total = (agg ?? []).reduce((s: number, r: any) => s + Number(r.balance ?? 0), 0);
    const negative = (agg ?? []).filter((r: any) => Number(r.balance ?? 0) < 0).length;
    const userCount = (agg ?? []).length;
    return { top: top ?? [], total, negative, userCount };
  });

// Tables whose rows are owned by user_id and are safely re-pointable to another user.
const TRANSFER_TABLES = [
  "applications",
  "birth_records",
  "voter_records",
  "customers",
  "ledger_entries",
  "nid_scans",
  "uploads",
  "vgf_programs",
  "vgf_beneficiaries",
  "tax_records",
  "custom_lists",
  "custom_list_members",
  "shop_products",
  "shop_sales",
  "shop_sale_items",
  "shop_consumables",
  "shop_consumable_txns",
  "shop_product_consumables",
  "shop_equipment",
  "shop_expenses",
  "shop_suppliers",
  "feedback",
] as const;

// Resolve target user by email OR phone OR raw user_id
async function resolveTargetUser(
  admin: ReturnType<typeof getAdmin>,
  query: string
): Promise<{ user_id: string; email: string | null; phone: string | null; full_name: string | null }> {
  const q = query.trim();
  if (!q) throw new Response("query required", { status: 400 });
  // UUID?
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q)) {
    const { data } = await admin.from("profiles").select("user_id,email,phone,full_name").eq("user_id", q).maybeSingle();
    if (data) return data as any;
  }
  const phone = q.replace(/\D/g, "");
  const { data: rows, error } = await admin
    .from("profiles")
    .select("user_id,email,phone,full_name")
    .or(`email.ilike.${q},phone.eq.${phone || q}`)
    .limit(2);
  if (error) throw new Response(error.message, { status: 500 });
  if (!rows || rows.length === 0) throw new Response("টার্গেট ইউজার পাওয়া যায়নি", { status: 404 });
  if (rows.length > 1) throw new Response("একাধিক ইউজার মিলছে — ইউনিক ইমেইল/ফোন দিন", { status: 400 });
  return rows[0] as any;
}

// Dry-run: count rows that would be transferred
export const adminPreviewTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { fromUserId: string; toQuery: string }) => input)
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    const target = await resolveTargetUser(admin, data.toQuery);
    if (target.user_id === data.fromUserId) {
      throw new Response("সোর্স ও টার্গেট একই ইউজার", { status: 400 });
    }
    const counts: Record<string, number> = {};
    for (const t of TRANSFER_TABLES) {
      const { count } = await admin
        .from(t as any)
        .select("*", { count: "exact", head: true })
        .eq("user_id", data.fromUserId);
      counts[t] = count ?? 0;
    }
    return { target, counts };
  });

// Execute the transfer (UPDATE user_id from source -> target)
export const adminTransferUserData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { fromUserId: string; toQuery: string; tables?: string[]; confirm: string }) => input
  )
  .handler(async ({ context, data }) => {
    const admin = getAdmin();
    await assertAdmin(admin, context.userId);
    if (data.confirm !== "TRANSFER") {
      throw new Response("নিশ্চিতকরণ মেলেনি (TRANSFER লিখুন)", { status: 400 });
    }
    const target = await resolveTargetUser(admin, data.toQuery);
    if (target.user_id === data.fromUserId) {
      throw new Response("সোর্স ও টার্গেট একই ইউজার", { status: 400 });
    }
    const allow = new Set<string>(TRANSFER_TABLES as unknown as string[]);
    const chosen = (data.tables && data.tables.length > 0 ? data.tables : (TRANSFER_TABLES as unknown as string[]))
      .filter((t) => allow.has(t));
    const result: Record<string, number> = {};
    for (const t of chosen) {
      const { data: rows, error } = await (admin.from(t as any) as any)
        .update({ user_id: target.user_id })
        .eq("user_id", data.fromUserId)
        .select("id");
      if (error) throw new Response(`${t}: ${error.message}`, { status: 500 });
      result[t] = (rows ?? []).length;
    }
    return { ok: true, target, transferred: result };
  });

export const TRANSFERABLE_TABLES = TRANSFER_TABLES;

