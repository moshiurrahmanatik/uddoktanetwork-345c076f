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
    // "Remember me" enforcement: if the user did NOT opt in to remembering,
    // we sign them out as soon as a fresh browser session starts (i.e. when
    // there's no in-tab marker yet). Within the same browsing session we keep
    // them logged in so refresh/navigation still works.
    try {
      const remember = localStorage.getItem("auth_remember");
      const aliveKey = "auth_session_alive";
      const alive = sessionStorage.getItem(aliveKey);
      if (remember === "0" && !alive) {
        void supabase.auth.signOut();
      }
      sessionStorage.setItem(aliveKey, "1");
    } catch { /* storage unavailable */ }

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
  if (typeof window !== "undefined") {
    // Hard navigate to the public home so we don't briefly render
    // an authenticated layout while the session clears.
    window.location.href = "/";
  }
}
