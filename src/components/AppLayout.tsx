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
          <footer className="relative mt-10 border-t border-border bg-gradient-to-b from-background to-muted/30">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
            <div className="mx-auto w-full max-w-6xl px-4 py-12">
              <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
                <div className="col-span-2">
                  <Link to="/" className="flex items-center gap-2">
                    <img src={branding.logoUrl} alt={branding.siteName} className="h-9 w-9 object-contain" width={36} height={36} />
                    <span className="text-base font-bold">{branding.siteName}</span>
                  </Link>
                  <p className="mt-3 max-w-sm text-xs leading-relaxed text-muted-foreground">
                    উদ্যোক্তা, কম্পিউটার দোকান ও ফ্রিল্যান্সারদের দৈনন্দিন কাজের সম্পূর্ণ সমাধান — সম্পূর্ণ বাংলায়।
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-primary hover:text-primary"><Facebook className="h-4 w-4" /></a>
                    <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-primary hover:text-primary"><Youtube className="h-4 w-4" /></a>
                    <a href="mailto:support@uddoktanetwork.com" aria-label="Email" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-primary hover:text-primary"><Mail className="h-4 w-4" /></a>
                    <Link to="/support" aria-label="Chat" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-primary hover:text-primary"><MessageCircle className="h-4 w-4" /></Link>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-foreground">প্ল্যাটফর্ম</div>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    <li><Link to="/auth" className="hover:text-primary">লগইন / সাইনআপ</Link></li>
                    <li><Link to="/services" className="hover:text-primary">সরকারি সেবা</Link></li>
                    <li><Link to="/help" className="hover:text-primary"><span className="inline-flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" /> সহায়তা গাইড</span></Link></li>
                    <li><a href="/#features" className="hover:text-primary">ফিচার</a></li>
                    <li><a href="/#faq" className="hover:text-primary">প্রশ্নোত্তর</a></li>
                  </ul>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-foreground">যোগাযোগ</div>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    <li><Link to="/support" className="hover:text-primary"><span className="inline-flex items-center gap-1"><LifeBuoy className="h-3.5 w-3.5" /> সাপোর্ট</span></Link></li>
                    <li><Link to="/contact" className="hover:text-primary"><span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> যোগাযোগ</span></Link></li>
                    <li><Link to="/about-developer" className="hover:text-primary"><span className="inline-flex items-center gap-1"><Sparkles className="h-3.5 w-3.5" /> ডেভেলপার</span></Link></li>
                  </ul>
                </div>
              </div>

              <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> নিরাপদ ও সুরক্ষিত</span>
                  <DateTimeBadge />
                </div>
                <div className="text-center sm:text-right">
                  <p>© {new Date().getFullYear()} {branding.siteName} — সর্বস্বত্ব সংরক্ষিত</p>
                  <p className="mt-0.5">
                    তৈরি করেছেন{" "}
                    <Link to="/about-developer" className="font-semibold text-primary hover:underline">
                      মোঃ মোশিউর রহমান আতিক
                    </Link>
                  </p>
                </div>
              </div>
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
          <div key={path} className="page-transition mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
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
      </div>
    </SidebarProvider>
    </ConfirmDialogProvider>
  );
}
