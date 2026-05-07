import { Outlet, Link, useRouterState } from "@tanstack/react-router";
import {
  FileText, MapPin, Home, BabyIcon, Users, Settings, LogIn, LogOut,
  ShieldCheck, LayoutDashboard, Fingerprint,
} from "lucide-react";
import { useAuth, signOut } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { RouteLoader } from "@/components/RouteLoader";

export function AppLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const isHome = path === "/";
  const isAdminRoute = path.startsWith("/admin");
  const { user } = useAuth();
  const { isAdmin } = useProfile();

  if (isAdminRoute) return (<><RouteLoader /><Outlet /></>);

  const isAuthRoute = path.startsWith("/auth") || path.startsWith("/reset-password");
  if (isAuthRoute) return (<><RouteLoader /><Outlet /></>);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#0a0a0f] text-white">
      {/* Animated mesh background — same vibe as login */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 left-1/2 h-[55rem] w-[55rem] -translate-x-1/2 rounded-full opacity-30 blur-[120px]"
          style={{ background: "radial-gradient(circle, #2da55a 0%, transparent 70%)" }} />
        <div className="absolute -bottom-40 -left-40 h-[40rem] w-[40rem] rounded-full opacity-25 blur-[100px]"
          style={{ background: "radial-gradient(circle, #6366f1 0%, transparent 70%)" }} />
        <div className="absolute -bottom-20 -right-20 h-[35rem] w-[35rem] rounded-full opacity-20 blur-[100px]"
          style={{ background: "radial-gradient(circle, #ec4899 0%, transparent 70%)" }} />
        <div className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(ellipse at top, black 35%, transparent 80%)",
          }} />
      </div>

      <RouteLoader />

      {/* Glass top nav */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/30 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="relative">
              <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-emerald-400 to-indigo-500 opacity-60 blur-md transition group-hover:opacity-90" />
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-indigo-500 shadow-lg">
                <Fingerprint className="h-4.5 w-4.5 text-white" />
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-bold tracking-tight">তথ্য ব্যবস্থাপনা</div>
              <div className="-mt-0.5 inline-flex items-center gap-1 text-[10px] text-white/50">
                <MapPin className="h-2.5 w-2.5" /> বাংলাদেশ
              </div>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center justify-end gap-1.5">
            {!isHome && (
              <>
                <NavPill to="/" icon={<Home className="h-3.5 w-3.5" />} label="হোম" active={path === "/"} />
                <NavPill to="/birth" icon={<BabyIcon className="h-3.5 w-3.5" />} label="জন্ম" active={path.startsWith("/birth")} />
                <NavPill to="/voters" icon={<Users className="h-3.5 w-3.5" />} label="ভোটার" active={path.startsWith("/voters")} />
                {user && !isAdmin && (
                  <NavPill to="/dashboard" icon={<LayoutDashboard className="h-3.5 w-3.5" />} label="ড্যাশবোর্ড" active={path.startsWith("/dashboard")} />
                )}
                {isAdmin && (
                  <NavPill to="/admin" icon={<ShieldCheck className="h-3.5 w-3.5" />} label="এডমিন" active={path.startsWith("/admin")} />
                )}
                <NavPill to="/settings" icon={<Settings className="h-3.5 w-3.5" />} label="সেটিংস" active={path.startsWith("/settings")} />
              </>
            )}
            {user ? (
              <button
                onClick={() => signOut()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                title={user.email ?? ""}
              >
                <LogOut className="h-3.5 w-3.5" /> লগআউট
              </button>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg shadow-emerald-500/30 transition hover:shadow-emerald-500/50"
              >
                <LogIn className="h-3.5 w-3.5" /> লগইন
              </Link>
            )}
          </nav>
        </div>

        {/* Optional hero strip on home */}
        {isHome && (
          <div className="border-t border-white/5 bg-black/20">
            <div className="mx-auto w-full max-w-6xl px-4 py-6 text-center sm:py-8">
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                <span className="bg-gradient-to-r from-emerald-300 via-white to-indigo-300 bg-clip-text text-transparent">
                  তথ্য ব্যবস্থাপনা সিস্টেম
                </span>
              </h1>
              <p className="mt-1 text-xs text-white/60 sm:text-sm">
                জন্ম নিবন্ধন ও ভোটার তালিকা অনুসন্ধান
              </p>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1">
        <div key={path} className="page-transition mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
          <Outlet />
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-black/30 py-6 text-center text-xs text-white/40 backdrop-blur-md">
        <div className="inline-flex items-center gap-2">
          <FileText className="h-3 w-3" /> © তথ্য ব্যবস্থাপনা সিস্টেম
        </div>
      </footer>
    </div>
  );
}

function NavPill({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
        active
          ? "bg-white/15 text-white shadow-inner ring-1 ring-white/20"
          : "text-white/60 hover:bg-white/10 hover:text-white"
      }`}
    >
      {icon} {label}
    </Link>
  );
}
