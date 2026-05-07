import { Outlet, Link, useRouterState } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { RouteLoader } from "@/components/RouteLoader";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";

export function AppLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const isAdminRoute = path.startsWith("/admin");

  // Super admin route uses its own full-screen dark layout
  if (isAdminRoute) return (<><RouteLoader /><Outlet /></>);

  // Auth & reset-password are full-screen — no chrome
  const isAuthRoute = path.startsWith("/auth") || path.startsWith("/reset-password");
  if (isAuthRoute) return (<><RouteLoader /><Outlet /></>);

  return (
    <SidebarProvider>
      <RouteLoader />
      <AppSidebar />
      <div className="flex min-h-screen w-full flex-1 flex-col bg-background">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-md sm:px-4">
          <SidebarTrigger className="h-9 w-9" />
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <FileText className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold sm:text-base">তথ্য ব্যবস্থাপনা সিস্টেম</span>
          </Link>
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
    </SidebarProvider>
  );
}
