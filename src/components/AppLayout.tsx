import { Outlet, Link, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { FileText, LogIn, Mail, LifeBuoy, BookOpen, Sparkles, ShieldCheck, Facebook, Youtube, MessageCircle } from "lucide-react";
import { startReminderLoop } from "@/lib/reminders";
import { RouteLoader } from "@/components/RouteLoader";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { CommandPalette } from "@/components/CommandPalette";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/UserMenu";
import { NotificationBell } from "@/components/NotificationBell";
import { BalanceBadge } from "@/components/BalanceBadge";
import { BottomNav } from "@/components/BottomNav";
import { MobileQrScannerFab } from "@/components/MobileQrScannerFab";
import { WalletGate } from "@/components/WalletGate";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { useBranding } from "@/lib/branding";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { AdSlot } from "@/components/AdSlot";
import { AnimationDebugBadge } from "@/components/AnimationDebugBadge";
import { DateTimeBadge } from "@/components/DateTimeBadge";
import { InstallAppPopup } from "@/components/InstallAppPopup";
import { BackupReminderGate } from "@/components/BackupReminderGate";
import { AiChatbot } from "@/components/AiChatbot";
import { OnboardingTour } from "@/components/OnboardingTour";
import { ProfileCompletionGate } from "@/components/ProfileCompletionGate";
import { PushAutoPrompt } from "@/components/PushAutoPrompt";

export function AppLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const branding = useBranding();
  const { user, loading: authLoading } = useAuth();
  const { isAdmin } = useProfile();
  useEffect(() => { startReminderLoop(); }, []);
  const isAdminRoute = path.startsWith("/admin");
  if (isAdminRoute) return (<ConfirmDialogProvider><RouteLoader /><CommandPalette /><Outlet /><div className="fixed bottom-3 right-3 z-40"><DateTimeBadge /></div><AnimationDebugBadge /></ConfirmDialogProvider>);

  const isAuthRoute = path.startsWith("/auth") || path.startsWith("/reset-password");
  if (isAuthRoute) return (<><RouteLoader /><Outlet /><AnimationDebugBadge /></>);

  // Fullscreen routes — no header/footer/sidebar (e.g. mobile QR upload bridge)
  const isFullscreen = path.startsWith("/m/upload") || path.startsWith("/verify/");
  if (isFullscreen) return (<><RouteLoader /><Outlet /><AnimationDebugBadge /></>);

  // Public landing layout for the home page and basic info pages (no sidebar).
  const isGuestLanding = path === "/" || path === "/support" || path === "/contact" || path === "/about-developer";
  if (isGuestLanding) {
    return (
      <ConfirmDialogProvider>
        <RouteLoader />
        <div className="flex min-h-screen w-full flex-col bg-background">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/60 glass px-3 sm:px-6">
            <Link to="/" className="flex items-center gap-2">
              <img src={branding.logoUrl} alt={branding.siteName} className="h-8 w-8 object-contain" width={32} height={32} />
              <span className="text-sm font-bold sm:text-base">{branding.siteName}</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle />
              {user ? (
                <UserMenu />
              ) : (
                <Link
                  to="/auth"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-card hover:opacity-90 sm:text-sm"
                >
                  <LogIn className="h-4 w-4" /> লগইন
                </Link>
              )}
            </div>
          </header>
          <main className="flex-1">
            <div className="mx-auto w-full max-w-6xl px-4"><AdSlot placement="header" /></div>
            <Outlet />
            <div className="mx-auto w-full max-w-6xl px-4"><AdSlot placement="footer" /></div>
          </main>
          <footer className="border-t border-border bg-background py-6 text-center text-xs text-muted-foreground">
            <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-2 px-4">
              <DateTimeBadge />
              <p>{branding.siteName}</p>
              <p>
                তৈরি করেছেন{" "}
                <Link to="/about-developer" className="font-semibold text-primary hover:underline">
                  মোঃ মোশিউর রহমান আতিক
                </Link>
              </p>
            </div>
          </footer>
          <AnimationDebugBadge />
          <InstallAppPopup />
        </div>
      </ConfirmDialogProvider>
    );
  }

  return (
    <ConfirmDialogProvider>
    <SidebarProvider>
      <RouteLoader />
      <CommandPalette />
      <AppSidebar />
      <div className="flex min-h-screen w-full flex-1 flex-col bg-background">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b border-border/60 glass px-2 sm:gap-2 sm:px-4">
          <SidebarTrigger className="h-10 w-10 shrink-0" />
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <img src={branding.logoUrl} alt={branding.siteName} className="h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8" width={32} height={32} />
            <span className="hidden text-sm font-bold sm:inline sm:text-base">{branding.siteName}</span>
          </Link>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              aria-label="খুঁজুন"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border/60 bg-muted/30 text-muted-foreground backdrop-blur-md transition-all hover:border-border hover:bg-muted active:scale-95 sm:hidden"
              onClick={() => {
                const ev = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true });
                window.dispatchEvent(ev);
              }}
            >
              <Search className="h-5 w-5" strokeWidth={2.25} />
            </button>
            <button
              type="button"
              onClick={() => {
                const ev = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true });
                window.dispatchEvent(ev);
              }}
              className="group relative hidden h-10 w-56 items-center rounded-full border border-border/60 bg-muted/30 pl-10 pr-12 text-left text-sm text-muted-foreground backdrop-blur-md transition-all hover:border-border hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 sm:flex lg:w-64"
            >
              <Search className="absolute left-3 h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" strokeWidth={2.25} />
              <span>খুঁজুন...</span>
              <kbd className="absolute right-2 inline-flex items-center rounded border border-border/60 bg-background/60 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">⌘K</kbd>
            </button>
            {!isAdmin && <BalanceBadge />}
            <div className="hidden sm:block"><ThemeToggle /></div>
            {!isAdmin && <NotificationBell />}
            <UserMenu />
          </div>
        </header>

        
        <main className="flex-1 pb-20 md:pb-0">
          <div key={path} className={`page-transition mx-auto w-full ${path === "/photo-editor" ? "min-w-0 px-3 py-3 sm:px-4" : "max-w-5xl px-4 py-6 sm:py-10"}`}>
            <PushAutoPrompt />
            <AdSlot placement="header" />
            <WalletGate><BackupReminderGate><Outlet /></BackupReminderGate></WalletGate>
            <AdSlot placement="footer" />
          </div>
        </main>

        <footer className="border-t border-border bg-background py-4 pb-24 text-center text-xs text-muted-foreground md:py-6 md:pb-6">
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-2 px-4">
            <DateTimeBadge />
            <p>{branding.siteName}</p>
            <p>
              তৈরি করেছেন{" "}
              <Link to="/about-developer" className="font-semibold text-primary hover:underline">
                মোঃ মোশিউর রহমান আতিক
              </Link>
            </p>
          </div>
        </footer>

        <BottomNav />
        <MobileQrScannerFab />
        <AiChatbot />
        <OnboardingTour />
        <AnimationDebugBadge />
        <InstallAppPopup />
        <ProfileCompletionGate />
      </div>
    </SidebarProvider>
    </ConfirmDialogProvider>
  );
}
