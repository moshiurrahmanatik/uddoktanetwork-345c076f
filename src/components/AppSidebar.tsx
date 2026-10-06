import { Link, useRouterState } from "@tanstack/react-router";
import { Home, BabyIcon, Users, Settings, LogIn, LogOut, ShieldCheck, LayoutDashboard, FileText, MapPin, HelpCircle, HandHeart, ScanLine, Wallet, ClipboardList, BarChart3, UserSquare2, Code2, Receipt, Calendar, Database, MessageSquare, Layers, Globe, StickyNote, Package, ShoppingCart, TrendingDown, Truck, Store, HardDrive, Wrench, BellRing, Briefcase, Clock, Boxes, Camera, LayoutTemplate, FolderOpen } from "lucide-react";

import { useAuth, signOut } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { useBranding } from "@/lib/branding";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

// Read cached account type synchronously so the correct sidebar renders on first paint
// instead of flashing the udyokta default while the profile is still loading.
const readCachedAccountType = (): "udyokta" | "shop" | "freelancer" | null => {
  try {
    const v = typeof window !== "undefined" ? localStorage.getItem("cached_account_type") : null;
    return v === "shop" || v === "freelancer" || v === "udyokta" ? v : null;
  } catch {
    return null;
  }
};

export function AppSidebar() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { user } = useAuth();
  const { isAdmin, profile, loading: profileLoading } = useProfile();
  const branding = useBranding();
  const { state, setOpenMobile, isMobile } = useSidebar();
  const collapsed = state === "collapsed";

  const isActive = (p: string, exact = false) =>
    exact ? path === p : path === p || path.startsWith(p + "/");

  const close = () => isMobile && setOpenMobile(false);

  // Prefer live profile; fall back to cached type during the initial load to avoid flicker.
  const cachedType = readCachedAccountType();
  const effectiveType = profile?.account_type ?? cachedType;
  const isShop = effectiveType === "shop";
  const isFreelancer = effectiveType === "freelancer";

  // True only when we genuinely don't know which sidebar to render yet.
  const sidebarUnknown = !!user && profileLoading && !cachedType && !profile;

  const udyoktaItems = [
    { to: "/udyokta", label: "ড্যাশবোর্ড", icon: LayoutDashboard, color: "#2563eb", exact: true },
    { to: "/hub", label: "কেন্দ্রীয় হাব", icon: Layers, color: "#7c3aed" },
    { to: "/services", label: "সরকারি সেবা", icon: Globe, color: "#0ea5e9" },
    { to: "/tools", label: "টুলস ও ক্যালকুলেটর", icon: Wrench, color: "#64748b" },
    { to: "/birth", label: "জন্ম নিবন্ধন", icon: BabyIcon, color: "#ec4899" },
    { to: "/voters", label: "ভোটার তালিকা", icon: Users, color: "#6366f1" },
    { to: "/tax", label: "ট্যাক্স / কর", icon: Receipt, color: "#dc2626" },
    { to: "/vgf", label: "ভি.জি.এফ কর্মসূচি", icon: HandHeart, color: "#e11d48" },
    { to: "/nid-scan", label: "NID OCR স্ক্যানার", icon: ScanLine, color: "#0891b2" },
    { to: "/birth-ocr", label: "জন্ম নিবন্ধন OCR", icon: BabyIcon, color: "#db2777" },
    { to: "/birth-ocr-batch", label: "ব্যাচ OCR স্ক্যান", icon: Layers, color: "#7c3aed" },
    { to: "/print-media", label: "প্রিন্ট মিডিয়া", icon: LayoutTemplate, color: "#d946ef" },
    { to: "/lists", label: "কাস্টম তালিকা", icon: ClipboardList, color: "#ca8a04" },
    { to: "/payments", label: "পেমেন্ট ট্র্যাকিং", icon: Wallet, color: "#059669" },
    { to: "/events", label: "ক্যালেন্ডার ও ইভেন্ট", icon: Calendar, color: "#f97316" },
    { to: "/notes", label: "নোটপ্যাড", icon: StickyNote, color: "#eab308" },
    { to: "/complaints", label: "অভিযোগ / আবেদন", icon: MessageSquare, color: "#ef4444" },
    { to: "/backup", label: "ব্যাকআপ ও পুনরুদ্ধার", icon: Database, color: "#475569" },
  ];

  const shopItems = [
    { to: "/dashboard", label: "দোকান ড্যাশবোর্ড", icon: Store, color: "#9333ea", exact: true },
    { to: "/services", label: "সরকারি সেবা", icon: Globe, color: "#0ea5e9" },
    { to: "/tools", label: "টুলস ও ক্যালকুলেটর", icon: Wrench, color: "#64748b" },
    { to: "/photo-editor", label: "AI ফটো এডিটর", icon: Camera, color: "#db2777" },
    { to: "/manual-editor", label: "ম্যানুয়াল ফটো এডিটর", icon: Camera, color: "#0891b2" },
    { to: "/bulk-photo", label: "বাল্ক ফটো এডিট", icon: Camera, color: "#059669" },
    { to: "/ai-document", label: "এআই ডকুমেন্ট", icon: FileText, color: "#7c3aed" },
    { to: "/manual-documents", label: "ম্যানুয়াল ডকুমেন্ট", icon: StickyNote, color: "#b45309" },
    { to: "/print-media", label: "প্রিন্ট মিডিয়া", icon: LayoutTemplate, color: "#d946ef" },
    { to: "/shop/sales", label: "বেচাকেনা", icon: ShoppingCart, color: "#16a34a" },
    { to: "/shop/products", label: "পণ্য ও সেবা", icon: Package, color: "#f59e0b" },
    { to: "/shop/assets", label: "মূলধন ও সম্পদ", icon: Boxes, color: "#7c3aed" },
    { to: "/shop/customers", label: "গ্রাহক", icon: Users, color: "#6366f1" },
    { to: "/shop/expenses", label: "খরচের হিসাব", icon: TrendingDown, color: "#dc2626" },
    { to: "/shop/dues", label: "বাকির খাতা", icon: Wallet, color: "#ea580c" },
    { to: "/shop/suppliers", label: "সাপ্লাইয়ার", icon: Truck, color: "#0891b2" },
    { to: "/shop/reports", label: "লাভ-ক্ষতি রিপোর্ট", icon: BarChart3, color: "#10b981" },
    { to: "/backup", label: "ব্যাকআপ ও পুনরুদ্ধার", icon: Database, color: "#475569" },
  ];

  const freelancerItems = [
    { to: "/", label: "হোম", icon: Home, color: "#2563eb", exact: true },
    { to: "/freelancer", label: "ফ্রিল্যান্সার ড্যাশবোর্ড", icon: LayoutDashboard, color: "#7c3aed", exact: true },
    { to: "/freelancer/projects", label: "প্রজেক্ট", icon: Briefcase, color: "#2563eb" },
    { to: "/freelancer/clients", label: "ক্লায়েন্ট", icon: Users, color: "#8b5cf6" },
    { to: "/freelancer/invoices", label: "ইনভয়েস", icon: FileText, color: "#16a34a" },
    { to: "/freelancer/time", label: "টাইম ট্র্যাকিং", icon: Clock, color: "#f59e0b" },
    { to: "/tools", label: "টুলস ও ক্যালকুলেটর", icon: Wrench, color: "#64748b" },
    { to: "/notes", label: "নোটপ্যাড", icon: StickyNote, color: "#eab308" },
    { to: "/backup", label: "ব্যাকআপ ও পুনরুদ্ধার", icon: Database, color: "#475569" },
  ];

  const mainItems = isFreelancer ? freelancerItems : isShop ? shopItems : udyoktaItems;

  const accountItems = [
    ...(user && !isAdmin ? [{ to: "/workspace", label: "আমার ওয়ার্কস্পেস", icon: LayoutDashboard, color: "#2563eb" }] : []),
    ...(user ? [{ to: "/my-files", label: "আমার ফাইল", icon: FolderOpen, color: "#0d9488" }] : []),
    ...(user && !isAdmin ? [
      { to: "/recharge", label: "রিচার্জ ও ব্যালেন্স", icon: Wallet, color: "#16a34a" },
      { to: "/referral", label: "রেফারেল প্রোগ্রাম", icon: HandHeart, color: "#ec4899" },
    ] : []),
    ...(isAdmin ? [{ to: "/admin", label: "সুপার এডমিন", icon: ShieldCheck, color: "#dc2626" }] : []),
    ...(user && !isAdmin ? [
      { to: "/storage", label: "স্টোরেজ ম্যানেজমেন্ট", icon: HardDrive, color: "#0891b2" },
      { to: "/storage-upgrade", label: "স্টোরেজ আপগ্রেড", icon: HardDrive, color: "#0ea5e9" },
    ] : []),
    { to: isShop ? "/shop/help" : "/help", label: "সহায়তা গাইড", icon: HelpCircle, color: "#f59e0b" },
    { to: isShop ? "/shop/settings" : "/settings", label: "সেটিংস", icon: Settings, color: "#64748b" },
    { to: "/about-developer", label: "ডেভেলপার পরিচিতি", icon: Code2, color: "#7c3aed" },
  ];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <Link to="/" onClick={close} className="flex items-center gap-2 px-2 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground">
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt={branding.siteName} className="h-full w-full object-contain" />
            ) : (
              <FileText className="h-5 w-5" />
            )}
          </div>
          {!collapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="truncate text-sm font-bold leading-tight">{branding.siteName}</span>
              <span className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                <MapPin className="h-3 w-3" /> বাংলাদেশ
              </span>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>মূল মেনু</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {sidebarUnknown
                ? Array.from({ length: 8 }).map((_, i) => (
                    <SidebarMenuItem key={`sk-${i}`}>
                      <div className="flex items-center gap-2 px-2 py-1.5">
                        <span className="h-6 w-6 shrink-0 animate-pulse rounded-md bg-sidebar-accent/60" />
                        {!collapsed && (
                          <span className="h-3 flex-1 animate-pulse rounded bg-sidebar-accent/60" />
                        )}
                      </div>
                    </SidebarMenuItem>
                  ))
                : mainItems.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton asChild isActive={isActive(item.to, item.exact)} tooltip={item.label}>
                        <Link to={item.to} onClick={close}>
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                            style={{ backgroundColor: `${item.color}22`, color: item.color }}
                          >
                            <item.icon className="h-3.5 w-3.5" />
                          </span>
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>অ্যাকাউন্ট</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {accountItems.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={isActive(item.to)} tooltip={item.label}>
                    <Link to={item.to} onClick={close}>
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                        style={{ backgroundColor: `${item.color}22`, color: item.color }}
                      >
                        <item.icon className="h-3.5 w-3.5" />
                      </span>
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          {user ? (
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => { close(); signOut(); }} tooltip="লগআউট">
                <LogOut className="h-4 w-4" />
                <span className="truncate">{user.email ?? "লগআউট"}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : (
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={isActive("/auth")} tooltip="লগইন">
                <Link to="/auth" onClick={close}>
                  <LogIn className="h-4 w-4" />
                  <span>লগইন</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
