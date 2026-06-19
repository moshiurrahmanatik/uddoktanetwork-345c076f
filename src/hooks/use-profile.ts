import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { orgStore } from "@/lib/org-store";

export type AccountStatus = "pending" | "approved" | "rejected" | "banned";
export type AccountType = "udyokta" | "shop" | "freelancer";

export type Profile = {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  address: string | null;
  payment_method: string | null;
  payment_reference: string | null;
  payment_screenshot_url: string | null;
  status: AccountStatus;
  account_type: AccountType;
  notes: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  referral_code: string | null;
  org_name: string | null;
  org_district: string | null;
  org_upazila: string | null;
  org_union: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  union_name: string | null;
  village: string | null;
  office_type: string | null;
  org_division: string | null;
  org_address: string | null;
  profile_completed_at: string | null;

};

export function useProfile() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setIsAdmin(false);
      setLoading(false);
      try { localStorage.removeItem("cached_account_type"); } catch { /* ignore */ }
      return;
    }
    setLoading(true);
    const [{ data: prof }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    setProfile((prof as Profile) ?? null);
    setIsAdmin(!!roles?.some((r) => r.role === "admin"));
    // Cache account_type so sidebar can render the correct variant instantly on next load.
    try {
      const at = (prof as Profile | null)?.account_type;
      if (at) localStorage.setItem("cached_account_type", at);
    } catch { /* ignore */ }
    // Auto-sync profile's org name to orgStore so prints/receipts have a default shop name.
    try {
      const orgName = (prof as Profile | null)?.org_name?.trim();
      if (orgName && !orgStore.get().name) orgStore.set({ name: orgName });
    } catch { /* ignore */ }
    setLoading(false);
  }, [user]);


  useEffect(() => {
    if (!authLoading) refresh();
  }, [authLoading, refresh]);

  return { profile, isAdmin, loading: loading || authLoading, refresh, user };
}
