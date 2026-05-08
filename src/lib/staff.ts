import { supabase } from "@/integrations/supabase/client";

export type StaffRow = {
  id: string;
  owner_id: string;
  staff_user_id: string;
  role: "owner" | "assistant";
  can_delete: boolean;
  can_edit_payments: boolean;
  created_at: string;
  // joined
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
};

export type MyStaffContext = {
  role: "owner" | "assistant";
  ownerId: string | null;
  canDelete: boolean;
  canEditPayments: boolean;
};

export async function fetchMyStaffContext(userId: string): Promise<MyStaffContext> {
  const { data } = await supabase
    .from("udc_staff")
    .select("owner_id, role, can_delete, can_edit_payments")
    .eq("staff_user_id", userId)
    .maybeSingle();
  if (!data) {
    return { role: "owner", ownerId: userId, canDelete: true, canEditPayments: true };
  }
  return {
    role: data.role as "owner" | "assistant",
    ownerId: data.owner_id,
    canDelete: data.can_delete,
    canEditPayments: data.can_edit_payments,
  };
}

export async function listStaff(ownerId: string): Promise<StaffRow[]> {
  const { data: staff, error } = await supabase
    .from("udc_staff")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error || !staff) return [];
  if (!staff.length) return [];
  const ids = staff.map((s) => s.staff_user_id);
  const { data: profs } = await supabase
    .from("profiles")
    .select("user_id, full_name, email, phone")
    .in("user_id", ids);
  const map = new Map((profs || []).map((p) => [p.user_id, p]));
  return staff.map((s) => ({
    ...(s as StaffRow),
    full_name: map.get(s.staff_user_id)?.full_name ?? null,
    email: map.get(s.staff_user_id)?.email ?? null,
    phone: map.get(s.staff_user_id)?.phone ?? null,
  }));
}

export async function findUserForStaff(query: string) {
  const { data, error } = await supabase.rpc("find_user_for_staff", { p_query: query.trim() });
  if (error) throw error;
  return (data || []) as Array<{ user_id: string; email: string | null; full_name: string | null; phone: string | null }>;
}

export async function addStaff(ownerId: string, staffUserId: string) {
  const { error } = await supabase.from("udc_staff").insert({
    owner_id: ownerId,
    staff_user_id: staffUserId,
    role: "assistant",
    can_delete: false,
    can_edit_payments: false,
  });
  if (error) throw error;
}

export async function updateStaffPermissions(
  id: string,
  patch: Partial<Pick<StaffRow, "can_delete" | "can_edit_payments">>,
) {
  const { error } = await supabase.from("udc_staff").update(patch).eq("id", id);
  if (error) throw error;
}

export async function removeStaff(id: string) {
  const { error } = await supabase.from("udc_staff").delete().eq("id", id);
  if (error) throw error;
}

export type AuditLog = {
  id: string;
  actor_id: string | null;
  owner_id: string;
  table_name: string;
  record_id: string | null;
  action: string;
  summary: string | null;
  created_at: string;
};

export async function fetchAuditLogs(ownerId: string, limit = 100): Promise<AuditLog[]> {
  const { data } = await supabase
    .from("audit_logs")
    .select("id, actor_id, owner_id, table_name, record_id, action, summary, created_at")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as AuditLog[]) || [];
}
