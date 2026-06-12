import { Navigate, Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { useProfile } from "@/hooks/use-profile";
import { PageSpinner } from "@/components/RouteLoader";
import { RequireAuth } from "@/components/RequireAuth";
import type { AccountType } from "@/hooks/use-profile";

/**
 * Restricts a page to a single account_type. Admins always pass.
 * Other account types are redirected to their own dashboard so a shop
 * user can never load freelancer/udyokta pages and vice-versa.
 */
export function AccountGate({
  allow,
  children,
}: {
  allow: AccountType;
  children: React.ReactNode;
}) {
  return (
    <RequireAuth>
      <Gate allow={allow}>{children}</Gate>
    </RequireAuth>
  );
}

function Gate({ allow, children }: { allow: AccountType; children: React.ReactNode }) {
  const { profile, isAdmin, loading } = useProfile();

  if (loading) return <PageSpinner label="লোড হচ্ছে…" />;
  if (isAdmin) return <>{children}</>;

  const type = profile?.account_type;
  if (type === allow) return <>{children}</>;

  if (type === "shop") return <Navigate to="/dashboard" replace />;
  if (type === "freelancer") return <Navigate to="/freelancer" replace />;
  if (type === "udyokta") return <Navigate to="/udyokta" replace />;

  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="text-lg font-bold">অনুমতি নেই</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        এই পেজটি আপনার একাউন্ট টাইপের জন্য নয়।
      </p>
      <Link
        to="/"
        className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
      >
        হোমে ফিরুন
      </Link>
    </div>
  );
}
