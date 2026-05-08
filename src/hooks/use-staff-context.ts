import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { fetchMyStaffContext, type MyStaffContext } from "@/lib/staff";

const DEFAULT: MyStaffContext = { role: "owner", ownerId: null, canDelete: true, canEditPayments: true };

export function useStaffContext() {
  const { user } = useAuth();
  const [ctx, setCtx] = useState<MyStaffContext>(DEFAULT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setCtx(DEFAULT);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchMyStaffContext(user.id).then((c) => {
      if (!cancelled) {
        setCtx(c);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  return { ...ctx, loading, isAssistant: ctx.role === "assistant", isOwner: ctx.role === "owner" };
}
