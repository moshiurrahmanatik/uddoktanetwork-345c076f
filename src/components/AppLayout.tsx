import { Outlet, Link, useRouterState } from "@tanstack/react-router";
import { FileText, MapPin, Home, BabyIcon, Users, Settings, LogIn, LogOut, ShieldCheck, LayoutDashboard } from "lucide-react";
import { useAuth, signOut } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { RouteLoader } from "@/components/RouteLoader";

export function AppLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const isHome = path === "/";
  const isAdminRoute = path.startsWith("/admin");
  const { user } = useAuth();
  const { isAdmin } = useProfile();

  // Super admin route uses its own full-screen dark layout
  if (isAdminRoute) return (<><RouteLoader /><Outlet /></>);

  // Auth & reset-password are full-screen — no header/footer
  const isAuthRoute = path.startsWith("/auth") || path.startsWith("/reset-password");
  if (isAuthRoute) return (<><RouteLoader /><Outlet /></>);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <RouteLoader />
      <header
        className="relative text-white"
        style={{ background: "linear-gradient(135deg, #2da55a 0%, #1a7a3f 100%)" }}
      >
        <div className="mx-auto w-full max-w-5xl px-4 py-7 text-center sm:py-10">
          <Link to="/" className="inline-flex items-center justify-center gap-2.5 sm:gap-3">
            <FileText className="h-7 w-7 sm:h-9 sm:w-9" />
            <h1 className="text-xl font-bold tracking-tight sm:text-3xl">
              তথ্য ব্যবস্থাপনা সিস্টেম
            </h1>
          </Link>
          <p className="mt-1.5 text-sm opacity-90 sm:text-base">
            জন্ম নিবন্ধন ও ভোটার তালিকা অনুসন্ধান
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs backdrop-blur sm:text-sm">
            <MapPin className="h-3.5 w-3.5" />
            বাংলাদেশ
          </div>

          <nav className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {!isHome && (
              <>
                <NavPill to="/" icon={<Home className="h-3.5 w-3.5" />} label="হোম" active={path === "/"} />
                <NavPill to="/birth" icon={<BabyIcon className="h-3.5 w-3.5" />} label="জন্ম নিবন্ধন" active={path.startsWith("/birth")} />
                <NavPill to="/voters" icon={<Users className="h-3.5 w-3.5" />} label="ভোটার" active={path.startsWith("/voters")} />
                <NavPill to="/settings" icon={<Settings className="h-3.5 w-3.5" />} label="সেটিংস" active={path.startsWith("/settings")} />
                {user && !isAdmin && <NavPill to="/dashboard" icon={<LayoutDashboard className="h-3.5 w-3.5" />} label="ড্যাশবোর্ড" active={path.startsWith("/dashboard")} />}
                {isAdmin && <NavPill to="/admin" icon={<ShieldCheck className="h-3.5 w-3.5" />} label="সুপার এডমিন" active={path.startsWith("/admin")} />}
              </>
            )}
            {user ? (
              <button
                onClick={() => signOut()}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white transition-all hover:bg-white/25"
                title={user.email ?? ""}
              >
                <LogOut className="h-3.5 w-3.5" /> লগআউট
              </button>
            ) : (
              <NavPill to="/auth" icon={<LogIn className="h-3.5 w-3.5" />} label="লগইন" active={path.startsWith("/auth")} />
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div key={path} className="page-transition mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-border bg-background py-6 text-center text-xs text-muted-foreground">
        <p>তথ্য ব্যবস্থাপনা সিস্টেম</p>
      </footer>
    </div>
  );
}

function NavPill({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
        active ? "bg-white text-primary shadow" : "bg-white/15 text-white hover:bg-white/25"
      }`}
    >
      {icon} {label}
    </Link>
  );
}

