import { Outlet, Link, useRouterState } from "@tanstack/react-router";
import { FileText, MapPin, Upload, Database, Home } from "lucide-react";

export function AppLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const isHome = path === "/";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Hero header — green gradient like reference */}
      <header
        className="relative text-white"
        style={{ background: "linear-gradient(135deg, #2da55a 0%, #1a7a3f 100%)" }}
      >
        <div className="mx-auto w-full max-w-5xl px-4 py-8 text-center sm:py-12">
          <Link to="/" className="inline-flex items-center justify-center gap-2.5 sm:gap-3">
            <FileText className="h-7 w-7 sm:h-9 sm:w-9" />
            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">ভোটার তালিকা সার্চ</h1>
          </Link>
          <p className="mt-2 text-sm opacity-90 sm:text-base">
            পিডিএফ আপলোড করুন এবং ভোটার খুঁজুন
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1.5 text-xs backdrop-blur sm:text-sm">
            <MapPin className="h-3.5 w-3.5" />
            বাংলাদেশ নির্বাচন কমিশন
          </div>

          {!isHome && (
            <nav className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <NavPill to="/" icon={<Home className="h-3.5 w-3.5" />} label="হোম" active={path === "/"} />
              <NavPill to="/upload" icon={<Upload className="h-3.5 w-3.5" />} label="আপলোড" active={path.startsWith("/upload")} />
              <NavPill to="/voters" icon={<Database className="h-3.5 w-3.5" />} label="ডাটাবেস" active={path.startsWith("/voters")} />
            </nav>
          )}
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-border bg-background py-6 text-center text-xs text-muted-foreground">
        <p>ভোটার তালিকা সার্চ সিস্টেম</p>
        <p className="mt-1">নির্বাচন কমিশন বাংলাদেশ</p>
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
