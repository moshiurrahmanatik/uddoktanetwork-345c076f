import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogIn, UserPlus, Mail, Lock, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "লগইন / সাইন-আপ — তথ্য ব্যবস্থাপনা সিস্টেম" },
      { name: "description", content: "নিজের অ্যাকাউন্টে লগইন করে আপলোড করা ডেটা যেকোনো ডিভাইস থেকে দেখুন।" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const routeByRole = async (uid: string) => {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid);
    const isAdmin = !!data?.some((r) => r.role === "admin");
    toast.success(isAdmin ? "লগইন সফল — এডমিন প্যানেলে নিয়ে যাচ্ছি…" : "লগইন সফল!");
    navigate({ to: isAdmin ? "/admin" : "/" });
  };
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) routeByRole(user.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setInfo(null); setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) throw error;
        setInfo("অ্যাকাউন্ট তৈরি হয়েছে! এখন লগইন করুন।");
        setMode("login");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) await routeByRole(data.user.id);
      }
    } catch (err: any) {
      setError(err?.message ?? "কিছু ভুল হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
        <FileText className="h-4 w-4" /> হোম
      </Link>
      <div className="mt-4 rounded-2xl border border-border bg-card p-6 shadow-card">
        <h1 className="text-2xl font-bold">
          {mode === "login" ? "লগইন করুন" : "নতুন অ্যাকাউন্ট"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          আপনার আপলোড করা সব ডেটা ক্লাউডে স্থায়ীভাবে সেভ থাকবে — যেকোনো ডিভাইস থেকে দেখতে পারবেন।
        </p>

        <form onSubmit={submit} className="mt-5 space-y-3">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="ইমেইল"
              className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
              className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
          {info && <p className="rounded-md bg-success/10 px-3 py-2 text-xs text-success">{info}</p>}

          <button
            type="submit" disabled={busy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-card transition-all hover:opacity-90 disabled:opacity-50"
          >
            {mode === "login" ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {busy ? "অপেক্ষা করুন…" : mode === "login" ? "লগইন" : "অ্যাকাউন্ট তৈরি"}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); setInfo(null); }}
          className="mt-4 w-full text-center text-xs text-muted-foreground hover:text-primary"
        >
          {mode === "login" ? "নতুন? এখানে অ্যাকাউন্ট তৈরি করুন" : "আগে থেকেই অ্যাকাউন্ট আছে? লগইন করুন"}
        </button>
      </div>
    </div>
  );
}
