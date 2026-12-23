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

type SharedState = {
  uid: string | null;
  profile: Profile | null;
  isAdmin: boolean;
  loading: boolean;
};

let sharedState: SharedState = { uid: null, profile: null, isAdmin: false, loading: true };
let inflightLoad: Promise<void> | null = null;
const listeners = new Set<(s: SharedState) => void>();

function emit(next: SharedState) {
  sharedState = next;
  listeners.forEach((fn) => fn(next));
}

export function patchSharedProfile(patch: Partial<Profile>) {
  if (!sharedState.profile) return;
  emit({ ...sharedState, profile: { ...sharedState.profile, ...patch }, loading: false });
}

export function useProfile() {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<SharedState>(() => sharedState);

  useEffect(() => {
    listeners.add(setState);
    setState(sharedState);
    return () => {
      listeners.delete(setState);
    };
  }, []);

  const load = useCallback(
    async (force = false) => {
      if (!user) {
        try {
          localStorage.removeItem("cached_account_type");
        } catch {
          /* ignore */
        }
        emit({ uid: null, profile: null, isAdmin: false, loading: false });
        return;
      }
      if (!force && sharedState.uid === user.id && !sharedState.loading && sharedState.profile) {
        return;
      }
      if (!force && inflightLoad && sharedState.uid === user.id) {
        return inflightLoad;
      }
      emit({ ...sharedState, uid: user.id, loading: sharedState.uid !== user.id || !sharedState.profile });
      const task = (async () => {
        const [{ data: prof }, { data: roles }] = await Promise.all([
          supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", user.id),
        ]);
        const nextProfile = (prof as Profile) ?? null;
        const nextIsAdmin = !!roles?.some((r: any) => r.role === "admin");
        try {
          const at = nextProfile?.account_type;
          if (at) localStorage.setItem("cached_account_type", at);
        } catch {
          /* ignore */
        }
        try {
          const orgName = nextProfile?.org_name?.trim();
          if (orgName && !orgStore.get().name) orgStore.set({ name: orgName });
        } catch {
          /* ignore */
        }
        emit({ uid: user.id, profile: nextProfile, isAdmin: nextIsAdmin, loading: false });
      })().finally(() => {
        inflightLoad = null;
      });
      inflightLoad = task;
      return task;
    },
    [user]
  );

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    if (!authLoading) void load(false);
  }, [authLoading, load]);

  return {
    profile: state.profile,
    isAdmin: state.isAdmin,
    loading: state.loading || authLoading,
    refresh,
    user,
  };
}
