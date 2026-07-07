import { supabase } from "@/integrations/supabase/client";

export type Wallet = {
  user_id: string;
  balance: number;
  last_charged_on: string | null;
  updated_at: string;
};

export type WalletTx = {
  id: string;
  user_id: string;
  kind: "recharge" | "daily_fee" | "referral_bonus" | "admin_adjust";
  amount: number;
  balance_after: number | null;
  note: string | null;
  ref_id: string | null;
  created_at: string;
};

export type RechargeRequest = {
  id: string;
  user_id: string;
  amount: number;
  method: string | null;
  reference: string | null;
  screenshot_url: string | null;
  sender_msisdn: string | null;
  status: "pending" | "approved" | "rejected";
  admin_notes: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
};

export const DAILY_FEE = 2;
export const MIN_RECHARGE = 60;

export async function getMyWallet(userId: string): Promise<Wallet | null> {
  const { data } = await supabase
    .from("user_wallets" as any)
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as any) ?? null;
}

export async function chargeDailyFee(): Promise<{
  ok: boolean;
  balance?: number;
  charged?: boolean;
  admin?: boolean;
  error?: string;
}> {
  const { data, error } = await supabase.rpc("charge_daily_fee" as any);
  if (error) return { ok: false, error: error.message };
  return (data as any) ?? { ok: false };
}

export async function listMyTransactions(userId: string, limit = 30) {
  const { data } = await supabase
    .from("wallet_transactions" as any)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as any[]) ?? [];
}

export async function listMyRecharges(userId: string) {
  const { data } = await supabase
    .from("recharge_requests" as any)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data as any[]) ?? [];
}

export async function createRechargeRequest(input: {
  user_id: string;
  amount: number;
  method: string;
  reference: string;
  screenshot_url?: string | null;
  sender_msisdn?: string | null;
}) {
  const { data, error } = await supabase
    .from("recharge_requests" as any)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function uploadRechargeScreenshot(userId: string, file: File): Promise<string> {
  // Quota check before upload
  const { data: q } = await supabase.rpc("check_storage_quota", { _size_bytes: file.size });
  const quota = q as { ok: boolean; error?: string; limit_mb?: number; max_mb?: number } | null;
  if (quota && !quota.ok) {
    if (quota.error === "file_too_large") throw new Error(`ফাইল খুব বড় — সর্বোচ্চ ${quota.max_mb}MB`);
    if (quota.error === "quota_exceeded") throw new Error(`স্টোরেজ পূর্ণ (সীমা ${quota.limit_mb}MB)। পুরনো ফাইল মুছুন।`);
    throw new Error("স্টোরেজ চেক ব্যর্থ");
  }
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${userId}/recharge-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("payment-proofs").upload(path, file, {
    upsert: false,
    cacheControl: "3600",
  });
  if (error) throw error;
  // Recalc usage
  await supabase.rpc("recalc_user_storage", { _user_id: userId });
  return path;
}

// Admin
export async function adminListPendingRecharges() {
  const { data, error } = await supabase
    .from("recharge_requests" as any)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as any[]) ?? [];
}

export async function approveRecharge(requestId: string) {
  const { data, error } = await supabase.rpc("approve_recharge" as any, {
    _request_id: requestId,
  });
  if (error) throw error;
  return data;
}

export async function rejectRecharge(requestId: string, notes?: string) {
  const { error } = await supabase.rpc("reject_recharge" as any, {
    _request_id: requestId,
    _notes: notes ?? null,
  });
  if (error) throw error;
}

export async function adminUpdateRecharge(requestId: string, patch: {
  amount?: number;
  method?: string | null;
  reference?: string | null;
  sender_msisdn?: string | null;
  notes?: string | null;
}) {
  const { error } = await supabase
    .from("recharge_requests" as any)
    .update(patch as any)
    .eq("id", requestId);
  if (error) throw error;
}

export async function getRechargeScreenshotUrl(path: string) {
  const { data } = await supabase.storage.from("payment-proofs").createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

export async function getMyReferralStats(userId: string) {
  const [{ data: profile }, { data: refs }] = await Promise.all([
    supabase.from("profiles").select("referral_code").eq("user_id", userId).maybeSingle(),
    supabase.from("referrals" as any).select("*").eq("referrer_id", userId),
  ]);
  return {
    code: (profile as any)?.referral_code ?? null,
    referrals: (refs as any[]) ?? [],
  };
}
