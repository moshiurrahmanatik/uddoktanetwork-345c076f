import { useAuth } from "@/hooks/use-auth";
import { Link } from "@tanstack/react-router";
import { LogIn, Loader2 } from "lucide-react";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-card">
        <h2 className="text-lg font-bold">লগইন প্রয়োজন</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          আপনার আপলোড করা ডেটা স্থায়ীভাবে সেভ রাখতে এবং যেকোনো ডিভাইস থেকে অ্যাক্সেস করতে লগইন করুন।
        </p>
        <Link
          to="/auth"
          className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90"
        >
          <LogIn className="h-4 w-4" /> লগইন / সাইন-আপ
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
