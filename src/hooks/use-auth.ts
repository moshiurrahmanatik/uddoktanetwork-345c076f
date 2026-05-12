// Lightweight auth hook around Supabase session.
// Keeps `user` reference stable when only the token refreshes — important
// so that effects keyed on `user` don't reload data (and close dialogs)
// every time the browser tab regains focus.
import { useEffect, useRef, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef<User | null>(null);

  useEffect(() => {
    const apply = (s: Session | null) => {
      setSession(s);
      const next = s?.user ?? null;
      const prev = userRef.current;
      // Only update user reference if the actual user identity changes,
      // not on TOKEN_REFRESHED events. This prevents cascading reloads.
      if (prev?.id !== next?.id) {
        userRef.current = next;
        setUser(next);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      apply(s);
    });
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      apply(s);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  return { session, user, loading };
}

export async function signOut() {
  await supabase.auth.signOut();
}
