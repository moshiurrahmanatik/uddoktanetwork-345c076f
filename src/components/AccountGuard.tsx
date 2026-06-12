import { Navigate, Link } from "@tanstack/react-router";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { useProfile, type AccountType } from "@/hooks/use-profile";
import { PageSpinner } from "@/components/RouteLoader";

type Props = {
  allow: AccountType | AccountType[];
  children: React.ReactNode;
};

/**
 * Restricts a page to one or more account types. Admins always pass.
 * Other account types are redirected to their own home dashboard so users
 * can't wander into another profile's workspace.
 */
export function AccountGuard({ allow, children }: Props) {
  return (
    <RequireAuth>
      <Inner allow={allow}>{children}</Inner>
    </RequireAuth>
  );
}

function Inner({ allow, children }: Props) {
  const { profile, isAdmin, loading } = useProfile();
  if (loading) return <PageSpinner label="লোড হচ্ছে…" />;
  if (isAdmin) return <>{children}</>;

  const allowed = Array.isArray(allow) ? allow : [allow];
  if (profile && allowed.includes(profile.account_type)) return <>{children}</>;

  // Send the user to their own dashboard rather than dead-ending here.
  if (profile?.account_type === "shop") return <Navigate to="/dashboard" replace />;
  if (profile?.account_type === "freelancer") return <Navigate to="/freelancer" replace />;
  if (profile?.account_type === "udyokta") return <Navigate to="/udyokta" replace />;

  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="text-lg font-bold">অনুমতি নেই</h1>
      <p className="mt-1 text-sm text-muted-foreground">এই পৃষ্ঠাটি আপনার অ্যাকাউন্ট টাইপের জন্য উন্মুক্ত নয়।</p>
      <Link to="/" className="mt-4 inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
        হোমে যান <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
