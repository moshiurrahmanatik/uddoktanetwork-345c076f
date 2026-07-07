import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  ArrowLeft, Check, X, Ban, Eye, RotateCcw, Loader2, ShieldCheck,
  Users as UsersIcon, Database, FileSpreadsheet, Crown, LogOut, Menu,
  Search, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, AlertTriangle,
  MessageSquare, LayoutDashboard, FolderTree, Settings as SettingsIcon, Globe,
  Wallet, Activity, Briefcase, Coins, Palette, LayoutGrid, Building2, Store, Megaphone, CreditCard, Bell,
} from "lucide-react";
import { NotificationBroadcaster } from "@/components/admin/NotificationBroadcaster";
import { AdsSettings } from "@/components/admin/AdsSettings";
import { PaymentSettings } from "@/components/admin/PaymentSettings";
import { AdminAlertsSettings } from "@/components/admin/AdminAlertsSettings";
import { signOut } from "@/hooks/use-auth";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { FeedbackManagement } from "@/components/admin/FeedbackManagement";
import { TutorialsAdmin } from "@/components/admin/TutorialsAdmin";
import { ContentBrowser } from "@/components/admin/ContentBrowser";
import { RechargeRequests } from "@/components/admin/RechargeRequests";
import { HolidaySettings } from "@/components/admin/HolidaySettings";
import { GovServicesAdmin } from "@/components/admin/GovServicesAdmin";
import { AuditLogFeed } from "@/components/admin/AuditLogFeed";
import { WalletConsole } from "@/components/admin/WalletConsole";
import { BrandingSettings } from "@/components/admin/BrandingSettings";
import { StorageConsole } from "@/components/admin/StorageConsole";
import { StorageFilesBrowser } from "@/components/admin/StorageFilesBrowser";
import { StorageUpgradeRequests } from "@/components/admin/StorageUpgradeRequests";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, type Profile, type AccountStatus } from "@/hooks/use-profile";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "সুপার এডমিন প্যানেল" }] }),
  component: AdminPage,
  errorComponent: ({ error, reset }) => (
    <div className="mx-auto max-w-md rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-foreground">
      <div className="mb-2 font-semibold">এডমিন প্যানেল লোড করা যায়নি</div>
      <div className="mb-3 break-words text-muted-foreground">
        {error instanceof Response ? `${error.status} ${error.statusText}` : (error as Error)?.message || String(error)}
      </div>
      <button onClick={() => reset()} className="mr-2 rounded-md bg-secondary px-3 py-1.5 hover:bg-secondary/80">আবার চেষ্টা</button>
      <Link to="/" className="inline-block rounded-md bg-secondary px-3 py-1.5 hover:bg-secondary/80">হোম</Link>
    </div>
  ),
});

type Stats = { users: number; pending: number; uploads: number; records: number };
type SortKey = "full_name" | "email" | "status" | "submitted_at";
type SortDir = "asc" | "desc";
type ActionKind = "approved" | "rejected" | "banned" | "unban";
type TabKey = "dashboard" | "users" | "overview" | "content" | "recharge" | "payment" | "alerts" | "wallet" | "audit" | "storage" | "storage_files" | "storage_upgrade" | "settings" | "services" | "branding" | "ads" | "feedback" | "tutorials" | "notify";

const PAGE_SIZE = 10;

const TABS: { k: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { k: "dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard },
  { k: "users", label: "ইউজার ম্যানেজমেন্ট", icon: UsersIcon },
  { k: "notify", label: "নোটিফিকেশন পাঠান", icon: Bell },
  { k: "recharge", label: "রিচার্জ অনুমোদন", icon: Wallet },
  { k: "payment", label: "পেমেন্ট সেটিংস", icon: CreditCard },
  { k: "alerts", label: "এডমিন অ্যালার্ট (WA/TG/Email)", icon: Bell },
  { k: "feedback", label: "ফিডব্যাক", icon: MessageSquare },
  { k: "wallet", label: "ওয়ালেট কনসোল", icon: Coins },
  { k: "storage_upgrade", label: "স্টোরেজ আপগ্রেড অনুরোধ", icon: Database },
  { k: "storage", label: "স্টোরেজ মনিটর", icon: Database },
  { k: "storage_files", label: "আপলোড ফাইলস", icon: FolderTree },
  { k: "audit", label: "অডিট লগ", icon: Activity },
  { k: "overview", label: "সিস্টেম ওভারভিউ", icon: LayoutGrid },
  { k: "content", label: "কন্টেন্ট ব্রাউজার", icon: FolderTree },
  { k: "services", label: "সরকারি সেবা", icon: Globe },
  { k: "branding", label: "ব্র্যান্ডিং ও লোগো", icon: Palette },
  { k: "ads", label: "বিজ্ঞাপন", icon: Megaphone },
  { k: "tutorials", label: "টিউটোরিয়াল ভিডিও", icon: MessageSquare },
  { k: "settings", label: "সেটিংস", icon: SettingsIcon },
];

function AdminPage() {
  const { isAdmin, loading: pLoading, user } = useProfile();
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [stats, setStats] = useState<Stats>({ users: 0, pending: 0, uploads: 0, records: 0 });

  const [search, setSearch] = usePersistentState<string>("admin.search", "");
  const [statusFilter, setStatusFilter] = usePersistentState<"all" | AccountStatus>("admin.statusFilter", "all");
  const [typeFilter, setTypeFilter] = usePersistentState<"all" | "udyokta" | "shop">("admin.typeFilter", "all");
  const [sortKey, setSortKey] = usePersistentState<SortKey>("admin.sortKey", "submitted_at");
  const [sortDir, setSortDir] = usePersistentState<SortDir>("admin.sortDir", "desc");
  const [page, setPage] = useState(1);
  const [tab, setTab] = usePersistentState<TabKey>("admin.tab", "dashboard");
  const [navOpen, setNavOpen] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{ kind: ActionKind; profile: Profile } | null>(null);
  const [confirmNotes, setConfirmNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    setRows((data as Profile[]) ?? []);
    setLoading(false);
  }, []);

  const loadStats = useCallback(async () => {
    const [u, p, up, br, vr] = await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("uploads").select("*", { count: "exact", head: true }),
      supabase.from("birth_records").select("*", { count: "exact", head: true }),
      supabase.from("voter_records").select("*", { count: "exact", head: true }),
    ]);
    setStats({
      users: u.count ?? 0,
      pending: p.count ?? 0,
      uploads: up.count ?? 0,
      records: (br.count ?? 0) + (vr.count ?? 0),
    });
  }, []);

  useEffect(() => {
    if (isAdmin) { load(); loadStats(); }
  }, [isAdmin, load, loadStats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (typeFilter !== "all" && (r.account_type ?? "udyokta") !== typeFilter) return false;
      if (!q) return true;
      return (
        (r.full_name ?? "").toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (r.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter, typeFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const av = (a[sortKey] ?? "") as string;
      const bv = (b[sortKey] ?? "") as string;
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  useEffect(() => { if (page > totalPages) setPage(1); }, [totalPages, page]);
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => { setPage(1); }, [search, statusFilter, typeFilter]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("asc"); }
  };

  const performAction = async () => {
    if (!confirmAction) return;
    const { profile: p, kind } = confirmAction;
    const status: AccountStatus = kind === "unban" ? "approved" : kind;
    const notes =
      kind === "rejected" ? (confirmNotes.trim() || null)
        : kind === "banned" ? (confirmNotes.trim() || "এডমিন ব্যান করেছেন")
          : null;
    setBusyId(p.id);
    const { error } = await supabase
      .from("profiles")
      .update({
        status, notes,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user?.id ?? null,
      })
      .eq("id", p.id);
    setBusyId(null);
    setConfirmAction(null);
    setConfirmNotes("");
    if (error) toast.error(error.message);
    else { toast.success("স্ট্যাটাস আপডেট হয়েছে"); load(); loadStats(); }
  };

  const askConfirm = (kind: ActionKind, profile: Profile) => {
    setConfirmNotes("");
    setConfirmAction({ kind, profile });
  };

  const viewProof = async (p: Profile) => {
    if (!p.payment_screenshot_url) return;
    const { data } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(p.payment_screenshot_url, 300);
    if (data?.signedUrl) setPreview({ url: data.signedUrl, name: p.full_name ?? "প্রমাণ" });
  };

  if (pLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-center text-destructive">
        <h2 className="text-lg font-bold">প্রবেশাধিকার নেই</h2>
        <p className="mt-1 text-sm">শুধু সুপার এডমিন এই পৃষ্ঠা দেখতে পারবেন।</p>
        <Link to="/workspace" className="mt-4 inline-block text-xs underline">ড্যাশবোর্ডে ফিরুন</Link>
      </div>
    );
  }

  const activeTab = TABS.find((t) => t.k === tab)!;
  const selectTab = (k: TabKey) => { setTab(k); setNavOpen(false); };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-4">
        <button
          onClick={() => setNavOpen(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted lg:hidden"
          aria-label="মেনু"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Crown className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold">সুপার এডমিন</div>
            <div className="hidden text-[10px] text-muted-foreground sm:block">সিস্টেম নিয়ন্ত্রণ ও ব্যবস্থাপনা</div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/workspace"
            className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15 sm:px-3"
            title="ইউজার প্যানেলে যান"
          >
            <LayoutGrid className="h-3.5 w-3.5" /> <span className="hidden xs:inline sm:inline">ইউজার প্যানেল</span>
          </Link>
          <button
            onClick={() => signOut()}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs hover:bg-muted"
          >
            <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">লগআউট</span>
          </button>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[260px_1fr]">
        {/* Desktop sidebar */}
        <aside className="hidden lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto lg:border-r lg:border-border lg:bg-card">
          <SideNav tab={tab} onSelect={selectTab} />
        </aside>

        {/* Mobile drawer */}
        {navOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setNavOpen(false)}>
            <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" />
            <aside
              className="absolute left-0 top-0 h-full w-72 max-w-[85%] overflow-y-auto border-r border-border bg-card shadow-glow"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div className="text-sm font-semibold">মেনু</div>
                <button
                  onClick={() => setNavOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted"
                  aria-label="বন্ধ"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <SideNav tab={tab} onSelect={selectTab} />
            </aside>
          </div>
        )}

        {/* Main content */}
        <main className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
          {/* Stats — only on dashboard tab */}
          {tab === "dashboard" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <StatCard icon={UsersIcon} label="মোট ইউজার" value={stats.users} />
              <StatCard icon={ShieldCheck} label="অপেক্ষমাণ" value={stats.pending} pulse={stats.pending > 0} />
              <StatCard icon={FileSpreadsheet} label="মোট আপলোড" value={stats.uploads} />
              <StatCard icon={Database} label="মোট রেকর্ড" value={stats.records} />
            </div>
          )}

          <section className="mt-5 min-w-0">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <activeTab.icon className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold sm:text-xl">{activeTab.label}</h2>
            </div>

          {tab === "dashboard" && <AdminDashboard onJump={(k: string) => selectTab(k as TabKey)} />}
          {tab === "feedback" && <PanelCard><FeedbackManagement /></PanelCard>}
          {tab === "overview" && <PanelCard><AdminOverview /></PanelCard>}
          {tab === "content" && <PanelCard><ContentBrowser /></PanelCard>}
          {tab === "recharge" && <PanelCard><RechargeRequests /></PanelCard>}
          {tab === "payment" && <PanelCard><PaymentSettings /></PanelCard>}
          {tab === "alerts" && <PanelCard><AdminAlertsSettings /></PanelCard>}
          {tab === "wallet" && <PanelCard><WalletConsole /></PanelCard>}
          {tab === "audit" && <PanelCard><AuditLogFeed /></PanelCard>}
          {tab === "storage" && <PanelCard><StorageConsole /></PanelCard>}
          {tab === "storage_files" && <PanelCard><StorageFilesBrowser /></PanelCard>}
          {tab === "storage_upgrade" && <PanelCard><StorageUpgradeRequests /></PanelCard>}
          {tab === "services" && <PanelCard><GovServicesAdmin /></PanelCard>}
          {tab === "settings" && <PanelCard><HolidaySettings /></PanelCard>}
          {tab === "branding" && <PanelCard><BrandingSettings /></PanelCard>}
          {tab === "ads" && <PanelCard><AdsSettings /></PanelCard>}
          {tab === "tutorials" && <PanelCard><TutorialsAdmin /></PanelCard>}
          {tab === "notify" && <PanelCard><NotificationBroadcaster /></PanelCard>}

          {tab === "users" && (
            <div className="space-y-5">
              {/* Hero header with quick stats specific to users */}
              <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-card sm:p-6">
                <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />
                <div className="relative flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                      <UsersIcon className="h-3 w-3" /> User Management
                    </div>
                    <h3 className="mt-2 text-xl font-bold sm:text-2xl">সকল ইউজার এক জায়গায়</h3>
                    <p className="mt-1 text-xs text-muted-foreground sm:text-sm">অনুমোদন, রিভিউ, ব্যান — সব কিছু নিয়ন্ত্রণ করুন এক ক্লিকে।</p>
                  </div>
                  <button
                    onClick={() => { load(); loadStats(); }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background/70 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-muted"
                    title="রিফ্রেশ"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> রিফ্রেশ
                  </button>
                </div>
                <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { label: "মোট", value: rows.length, icon: UsersIcon, tone: "text-primary bg-primary/10" },
                    { label: "অপেক্ষমাণ", value: rows.filter((r) => r.status === "pending").length, icon: ShieldCheck, tone: "text-amber-600 dark:text-amber-400 bg-amber-500/10" },
                    { label: "অনুমোদিত", value: rows.filter((r) => r.status === "approved").length, icon: Check, tone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10" },
                    { label: "ব্যান/রিজেক্ট", value: rows.filter((r) => r.status === "banned" || r.status === "rejected").length, icon: Ban, tone: "text-destructive bg-destructive/10" },
                  ].map((s) => (
                    <div key={s.label} className="group flex items-center gap-2.5 rounded-2xl border border-border/60 bg-background/60 p-3 backdrop-blur transition-all hover:border-primary/50 hover:shadow-card">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${s.tone}`}>
                        <s.icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</div>
                        <div className="text-lg font-bold leading-tight">{s.value.toLocaleString("bn-BD")}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <PanelCard>
                {/* Filter toolbar */}
                <div className="flex flex-col gap-3">
                  {/* Segmented: account type */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex flex-wrap rounded-2xl border border-border bg-muted/40 p-1">
                      {([
                        { k: "all", label: "সবাই", icon: UsersIcon },
                        { k: "udyokta", label: "উদ্যোক্তা", icon: Building2 },
                        { k: "shop", label: "দোকানদার", icon: Store },
                      ] as const).map((t) => {
                        const count = t.k === "all" ? rows.length : rows.filter((r) => (r.account_type ?? "udyokta") === t.k).length;
                        const active = typeFilter === t.k;
                        return (
                          <button
                            key={t.k}
                            onClick={() => setTypeFilter(t.k)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                              active ? "bg-primary text-primary-foreground shadow-card" : "text-muted-foreground hover:bg-background hover:text-foreground"
                            }`}
                          >
                            <t.icon className="h-3.5 w-3.5" /> {t.label}
                            <span className={`ml-1 rounded-full px-1.5 text-[10px] ${active ? "bg-background/25" : "bg-muted"}`}>
                              {count.toLocaleString("bn-BD")}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="hidden text-[11px] text-muted-foreground sm:block">
                      মোট {sorted.length.toLocaleString("bn-BD")} জন · পৃষ্ঠা {page}/{totalPages}
                    </div>
                  </div>

                  {/* Search + status */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="নাম, ইমেইল বা ফোনে সার্চ…"
                        className="h-11 w-full rounded-2xl border border-border bg-background pl-9 pr-9 text-sm outline-none transition-colors focus:border-primary focus:shadow-card"
                      />
                      {search && (
                        <button
                          onClick={() => setSearch("")}
                          className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                          aria-label="ক্লিয়ার"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="h-11 rounded-2xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    >
                      <option value="all">সব স্ট্যাটাস</option>
                      <option value="pending">অপেক্ষমাণ</option>
                      <option value="approved">অনুমোদিত</option>
                      <option value="rejected">প্রত্যাখ্যাত</option>
                      <option value="banned">ব্যানড</option>
                    </select>
                    {(search || statusFilter !== "all" || typeFilter !== "all") && (
                      <button
                        onClick={() => { setSearch(""); setStatusFilter("all"); setTypeFilter("all"); }}
                        className="inline-flex h-11 items-center justify-center gap-1 rounded-2xl border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"
                      >
                        <X className="h-3.5 w-3.5" /> ফিল্টার ক্লিয়ার
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground sm:hidden">
                    মোট {sorted.length.toLocaleString("bn-BD")} জন · পৃষ্ঠা {page}/{totalPages}
                  </div>
                </div>

                {/* Desktop table */}
                <div className="mt-5 hidden overflow-hidden rounded-2xl border border-border md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gradient-to-r from-muted to-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <Th label="নাম" k="full_name" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="ইমেইল" k="email" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="স্ট্যাটাস" k="status" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="জমা" k="submitted_at" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <th className="px-3 py-3 text-right">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {loading ? (
                        <tr><td colSpan={5} className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></td></tr>
                      ) : pageRows.length === 0 ? (
                        <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">কোনো ইউজার পাওয়া যায়নি।</td></tr>
                      ) : (
                        pageRows.map((p) => (
                          <tr key={p.id} className="group transition-colors hover:bg-primary/[0.03]">
                            <td className="px-3 py-3 align-top">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={p.full_name || p.email || "?"} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate font-semibold">{p.full_name || "—"}</span>
                                    <TypeBadge type={p.account_type} />
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">📞 {p.phone || "—"}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 align-top text-muted-foreground">{p.email}</td>
                            <td className="px-3 py-3 align-top"><StatusBadge status={p.status} /></td>
                            <td className="px-3 py-3 align-top text-[11px] text-muted-foreground">
                              {p.submitted_at ? new Date(p.submitted_at).toLocaleString("bn-BD") : "—"}
                            </td>
                            <td className="px-3 py-3 align-top">
                              <UserActions p={p} busyId={busyId} askConfirm={askConfirm} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="mt-5 grid gap-3 md:hidden">
                  {loading ? (
                    <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
                  ) : pageRows.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground">
                      কোনো ইউজার পাওয়া যায়নি।
                    </div>
                  ) : (
                    pageRows.map((p) => (
                      <div key={p.id} className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-card transition-all hover:border-primary/50 hover:shadow-glow">
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary/40 via-primary/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                        <div className="flex items-start gap-3">
                          <Avatar name={p.full_name || p.email || "?"} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-semibold">{p.full_name || "—"}</span>
                                <TypeBadge type={p.account_type} />
                              </div>
                              <StatusBadge status={p.status} />
                            </div>
                            <div className="mt-0.5 truncate text-xs text-muted-foreground">{p.email}</div>
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                              <span>📞 {p.phone || "—"}</span>
                              {p.submitted_at && <span>🕒 {new Date(p.submitted_at).toLocaleDateString("bn-BD")}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-border pt-3">
                          <UserActions p={p} busyId={busyId} askConfirm={askConfirm} />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {totalPages > 1 && (
                  <div className="mt-5 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> পূর্ববর্তী
                    </button>
                    <div className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
                      পৃষ্ঠা <span className="font-bold text-foreground">{page}</span> / {totalPages}
                    </div>
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-40"
                    >
                      পরবর্তী <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </PanelCard>
            </div>
          )}
          </section>
        </main>
      </div>

      {preview && (
        <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-background/80 backdrop-blur-sm" onClick={() => setPreview(null)}>
          <div className="max-h-full max-w-3xl overflow-auto rounded-2xl border border-border bg-card p-2 shadow-glow">
            <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-auto rounded-xl" />
          </div>
        </div>
      )}

      {confirmAction && (
        <ConfirmModal
          action={confirmAction}
          notes={confirmNotes}
          onNotesChange={setConfirmNotes}
          busy={busyId === confirmAction.profile.id}
          onCancel={() => { setConfirmAction(null); setConfirmNotes(""); }}
          onConfirm={performAction}
        />
      )}
    </div>
  );
}

function SideNav({ tab, onSelect }: { tab: TabKey; onSelect: (k: TabKey) => void }) {
  return (
    <nav className="p-2">
      {TABS.map(({ k, label, icon: Icon }) => (
        <button
          key={k}
          onClick={() => onSelect(k)}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all ${
            tab === k
              ? "bg-primary text-primary-foreground shadow-card"
              : "text-foreground hover:bg-muted"
          }`}
        >
          <Icon className="h-4 w-4" />
          <span className="flex-1 truncate">{label}</span>
        </button>
      ))}
      <Link
        to="/admin/feedback"
        className="mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
      >
        <MessageSquare className="h-4 w-4" />
        <span className="flex-1">ফিডব্যাক ম্যানেজমেন্ট</span>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
      </Link>
    </nav>
  );
}

function PanelCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
      {children}
    </div>
  );
}

function StatCard({
  icon: Icon, label, value, pulse,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; pulse?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card transition-all hover:border-primary/60 sm:p-5">
      <div className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
        {pulse && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-ping rounded-full bg-primary" />}
      </div>
      <div className="mt-3 text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-2xl font-bold sm:text-3xl">{value.toLocaleString("bn-BD")}</div>
    </div>
  );
}

function TypeBadge({ type }: { type?: string | null }) {
  const isShop = type === "shop";
  const Icon = isShop ? Store : Building2;
  return (
    <span
      title={isShop ? "দোকানদার" : "উদ্যোক্তা"}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
        isShop ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-sky-500/15 text-sky-700 dark:text-sky-400"
      }`}
    >
      <Icon className="h-2.5 w-2.5" /> {isShop ? "দোকান" : "উদ্যোক্তা"}
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  const init = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-sm font-bold text-primary">
      {init}
    </div>
  );
}

function UserActions({
  p, busyId, askConfirm,
}: {
  p: Profile;
  busyId: string | null;
  askConfirm: (k: ActionKind, p: Profile) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Link
        to="/admin/$userId"
        params={{ userId: p.user_id }}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary/15 px-2 text-[11px] font-semibold text-primary hover:bg-primary/25"
        title="ইউজার ওয়ার্কস্পেস — সকল ডেটা এডিট/মুছুন"
      >
        <Briefcase className="h-3.5 w-3.5" /> ওয়ার্কস্পেস
      </Link>
      {p.status !== "approved" && (
        <IconBtn tone="success" disabled={busyId === p.id} onClick={() => askConfirm("approved", p)} title="অনুমোদন">
          <Check className="h-3.5 w-3.5" />
        </IconBtn>
      )}
      {p.status !== "rejected" && p.status !== "banned" && (
        <IconBtn disabled={busyId === p.id} onClick={() => askConfirm("rejected", p)} title="প্রত্যাখ্যান">
          <X className="h-3.5 w-3.5" />
        </IconBtn>
      )}
      {p.status === "approved" && (
        <IconBtn tone="danger" disabled={busyId === p.id} onClick={() => askConfirm("banned", p)} title="ব্যান">
          <Ban className="h-3.5 w-3.5" />
        </IconBtn>
      )}
      {p.status === "banned" && (
        <IconBtn disabled={busyId === p.id} onClick={() => askConfirm("unban", p)} title="আনব্যান">
          <RotateCcw className="h-3.5 w-3.5" />
        </IconBtn>
      )}
    </div>
  );
}

function Th({ label, k, sortKey, sortDir, onClick }: {
  label: string; k: SortKey; sortKey: SortKey; sortDir: SortDir; onClick: (k: SortKey) => void;
}) {
  const active = sortKey === k;
  const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className="px-3 py-2.5">
      <button onClick={() => onClick(k)} className={`inline-flex items-center gap-1 hover:text-primary ${active ? "text-primary" : ""}`}>
        {label} <Icon className="h-3 w-3" />
      </button>
    </th>
  );
}

function IconBtn({
  children, onClick, disabled, title, tone,
}: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; title: string;
  tone?: "success" | "danger";
}) {
  const cls =
    tone === "success" ? "bg-emerald-500 text-foreground hover:bg-emerald-600"
    : tone === "danger" ? "bg-destructive text-destructive-foreground hover:opacity-90"
    : "border border-border bg-card text-foreground hover:bg-muted";
  return (
    <button title={title} onClick={onClick} disabled={disabled}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-all ${cls} disabled:opacity-50`}>
      {children}
    </button>
  );
}

function StatusBadge({ status }: { status: AccountStatus }) {
  const map: Record<AccountStatus, { label: string; cls: string }> = {
    pending: { label: "অপেক্ষমাণ", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
    approved: { label: "অনুমোদিত", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
    rejected: { label: "প্রত্যাখ্যাত", cls: "bg-destructive/15 text-destructive border-destructive/30" },
    banned: { label: "ব্যানড", cls: "bg-muted text-muted-foreground border-border" },
  };
  const { label, cls } = map[status];
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
}

function ConfirmModal({
  action, notes, onNotesChange, busy, onCancel, onConfirm,
}: {
  action: { kind: ActionKind; profile: Profile };
  notes: string; onNotesChange: (v: string) => void;
  busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const meta: Record<ActionKind, { title: string; desc: string; btn: string; tone: string }> = {
    approved: { title: "অনুমোদন নিশ্চিত করুন", desc: "এই ইউজারকে অনুমোদন দেওয়া হবে এবং সম্পূর্ণ অ্যাক্সেস পাবেন।", btn: "অনুমোদন করুন", tone: "bg-emerald-500 text-foreground hover:bg-emerald-600" },
    rejected: { title: "প্রত্যাখ্যান নিশ্চিত করুন", desc: "এই ইউজারের আবেদন প্রত্যাখ্যাত হবে।", btn: "প্রত্যাখ্যান করুন", tone: "bg-destructive text-destructive-foreground hover:opacity-90" },
    banned: { title: "ব্যান নিশ্চিত করুন", desc: "এই ইউজারের সমস্ত অ্যাক্সেস বন্ধ হয়ে যাবে।", btn: "ব্যান করুন", tone: "bg-destructive text-destructive-foreground hover:opacity-90" },
    unban: { title: "আনব্যান নিশ্চিত করুন", desc: "ইউজার পুনরায় অ্যাক্সেস ফিরে পাবেন।", btn: "আনব্যান করুন", tone: "bg-emerald-500 text-foreground hover:bg-emerald-600" },
  };
  const m = meta[action.kind];
  const showNotes = action.kind === "rejected" || action.kind === "banned";

  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-background/70 backdrop-blur-sm" onClick={onCancel}>
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-glow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold">{m.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{m.desc}</p>
            <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3 text-xs">
              <div className="font-semibold">{action.profile.full_name || "(নাম নেই)"}</div>
              <div className="text-muted-foreground">{action.profile.email}</div>
            </div>
            {showNotes && (
              <div className="mt-3">
                <label className="text-xs text-muted-foreground">কারণ {action.kind === "rejected" ? "(ঐচ্ছিক)" : ""}</label>
                <textarea
                  value={notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  rows={2}
                  placeholder="ইউজার এই কারণটি দেখতে পারবেন"
                  className="mt-1 w-full rounded-xl border border-border bg-background p-2 text-sm outline-none focus:border-primary"
                />
              </div>
            )}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-border bg-card px-4 py-2 text-xs hover:bg-muted disabled:opacity-50"
          >
            বাতিল
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold shadow-card disabled:opacity-50 ${m.tone}`}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {m.btn}
          </button>
        </div>
      </div>
    </div>
  );
}
