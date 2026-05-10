import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useProfile } from "@/hooks/use-profile";

type Ctx = {
  ownerId: string | null;
  ownerLabel: string | null;
  isImpersonating: boolean;
  setOwner: (id: string | null, label?: string | null) => void;
};

const AdminOwnerContext = createContext<Ctx | null>(null);

export function AdminOwnerProvider({ children }: { children: ReactNode }) {
  const [owner, setOwnerState] = useState<{ id: string | null; label: string | null }>({
    id: null,
    label: null,
  });
  const value = useMemo<Ctx>(
    () => ({
      ownerId: owner.id,
      ownerLabel: owner.label,
      isImpersonating: owner.id !== null,
      setOwner: (id, label) => setOwnerState({ id, label: label ?? null }),
    }),
    [owner.id, owner.label]
  );
  return <AdminOwnerContext.Provider value={value}>{children}</AdminOwnerContext.Provider>;
}

/**
 * Returns the user_id that data on the current page should be scoped to.
 * - For regular users: their own id.
 * - For admins with no impersonation: their own id.
 * - For admins viewing-as a user: that user's id.
 */
export function useDataOwner(): { ownerId: string | null; isImpersonating: boolean; ownerLabel: string | null } {
  const ctx = useContext(AdminOwnerContext);
  const { user } = useProfile();
  if (ctx?.ownerId) {
    return { ownerId: ctx.ownerId, isImpersonating: true, ownerLabel: ctx.ownerLabel };
  }
  return { ownerId: user?.id ?? null, isImpersonating: false, ownerLabel: null };
}

export function useAdminOwnerCtx(): Ctx {
  const ctx = useContext(AdminOwnerContext);
  if (!ctx) {
    return {
      ownerId: null,
      ownerLabel: null,
      isImpersonating: false,
      setOwner: () => {},
    };
  }
  return ctx;
}
