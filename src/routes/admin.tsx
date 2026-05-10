import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  ArrowLeft, Check, X, Ban, Eye, RotateCcw, Loader2, ShieldCheck,
  Users as UsersIcon, Database, FileSpreadsheet, LogOut, Crown,
  Search, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, AlertTriangle,
  MessageSquare, ExternalLink, LayoutDashboard, FolderTree, Settings as SettingsIcon, Globe,
  Sparkles, Wallet, Activity, Briefcase, Coins,
} from "lucide-react";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { ContentBrowser } from "@/components/admin/ContentBrowser";
import { RechargeRequests } from "@/components/admin/RechargeRequests";
import { HolidaySettings } from "@/components/admin/HolidaySettings";
import { GovServicesAdmin } from "@/components/admin/GovServicesAdmin";
import { AuditLogFeed } from "@/components/admin/AuditLogFeed";
import { WalletConsole } from "@/components/admin/WalletConsole";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, type Profile, type AccountStatus } from "@/hooks/use-profile";
import { signOut } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "সুপার এডমিন প্যানেল" }] }),
  component: AdminPage,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-slate-100">
      <div className="max-w-md rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm">
        <div className="font-semibold mb-2">এডমিন প্যানেল লোড করা যায়নি</div>
        <div className="text-red-200 break-words mb-3">
          {error instanceof Response ? `${error.status} ${error.statusText}` : (error as Error)?.message || String(error)}
        </div>
        <button onClick={() => reset()} className="rounded-md bg-white/10 px-3 py-1.5 hover:bg-white/20 mr-2">আবার চেষ্টা</button>
        <Link to="/" className="rounded-md bg-white/10 px-3 py-1.5 hover:bg-white/20 inline-block">হোম</Link>
      </div>
    </div>
  ),
});

type Stats = { users: number; pending: number; uploads: number; records: number };
type SortKey = "full_name" | "email" | "status" | "payment_method" | "submitted_at";
type SortDir = "asc" | "desc";
type ActionKind = "approved" | "rejected" | "banned" | "unban";
type TabKey = "users" | "overview" | "content" | "recharge" | "wallet" | "audit" | "settings" | "services";

const PAGE_SIZE = 10;

const TABS: { k: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; hue: string }[] = [
  { k: "users", label: "ইউজার ম্যানেজমেন্ট", icon: UsersIcon, hue: "from-blue-500 to-indigo-600" },
  { k: "overview", label: "সিস্টেম ওভারভিউ", icon: LayoutDashboard, hue: "from-emerald-500 to-teal-600" },
  { k: "wallet", label: "ওয়ালেট কনসোল", icon: Coins, hue: "from-green-500 to-emerald-600" },
  { k: "recharge", label: "রিচার্জ অনুমোদন", icon: Wallet, hue: "from-amber-500 to-orange-600" },
  { k: "audit", label: "অডিট লগ", icon: Activity, hue: "from-rose-500 to-pink-600" },
  { k: "content", label: "কন্টেন্ট ব্রাউজার", icon: FolderTree, hue: "from-fuchsia-500 to-purple-600" },
  { k: "services", label: "সরকারি সেবা", icon: Globe, hue: "from-sky-500 to-cyan-600" },
  { k: "settings", label: "সেটিংস", icon: SettingsIcon, hue: "from-slate-500 to-slate-700" },
];

function AdminPage() {
  const { isAdmin, loading: pLoading, user } = useProfile();
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [stats, setStats] = useState<Stats>({ users: 0, pending: 0, uploads: 0, records: 0 });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AccountStatus>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("submitted_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<TabKey>("users");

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

  const methods = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.payment_method && set.add(r.payment_method));
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (methodFilter !== "all" && (r.payment_method ?? "") !== methodFilter) return false;
      if (!q) return true;
      return (
        (r.full_name ?? "").toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (r.phone ?? "").toLowerCase().includes(q) ||
        (r.payment_reference ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter, methodFilter]);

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
  useEffect(() => { setPage(1); }, [search, statusFilter, methodFilter]);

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
        <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-center text-red-400">
        <h2 className="text-lg font-bold">প্রবেশাধিকার নেই</h2>
        <p className="mt-1 text-sm">শুধু সুপার এডমিন এই পৃষ্ঠা দেখতে পারবেন।</p>
        <Link to="/dashboard" className="mt-4 inline-block text-xs underline">ড্যাশবোর্ডে ফিরুন</Link>
      </div>
    );
  }

  const activeTab = TABS.find((t) => t.k === tab)!;

  return (
    <div className="-mx-4 -my-6 min-h-screen bg-slate-950 text-slate-100 sm:-my-10">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute top-1/3 -right-32 h-96 w-96 rounded-full bg-purple-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Header */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-amber-950/40 p-5 shadow-[0_8px_60px_-15px_rgba(245,158,11,0.3)] backdrop-blur-xl sm:p-7">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-500/20 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs text-slate-400 transition-colors hover:text-amber-400">
                <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ডে ফিরুন
              </Link>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 shadow-lg shadow-amber-500/30 sm:h-14 sm:w-14">
                  <Crown className="h-6 w-6 text-slate-950 sm:h-7 sm:w-7" />
                </div>
                <div>
                  <h1 className="bg-gradient-to-r from-white via-amber-100 to-amber-300 bg-clip-text text-xl font-bold text-transparent sm:text-2xl">
                    সুপার এডমিন প্যানেল
                  </h1>
                  <p className="flex items-center gap-1 text-[11px] text-slate-400 sm:text-xs">
                    <Sparkles className="h-3 w-3 text-amber-400" /> সম্পূর্ণ সিস্টেম নিয়ন্ত্রণ ও ব্যবস্থাপনা
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 backdrop-blur transition-all hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" /> লগআউট
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <StatCard icon={UsersIcon} label="মোট ইউজার" value={stats.users} grad="from-blue-500 to-indigo-600" />
          <StatCard icon={ShieldCheck} label="অপেক্ষমাণ" value={stats.pending} grad="from-amber-500 to-orange-600" pulse={stats.pending > 0} />
          <StatCard icon={FileSpreadsheet} label="মোট আপলোড" value={stats.uploads} grad="from-emerald-500 to-teal-600" />
          <StatCard icon={Database} label="মোট রেকর্ড" value={stats.records} grad="from-fuchsia-500 to-purple-600" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[280px_1fr]">
          {/* Side rail / mobile pills */}
          <aside className="lg:sticky lg:top-4 lg:self-start">
            {/* Mobile pills */}
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TABS.map(({ k, label, icon: Icon, hue }) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    tab === k
                      ? `border-transparent bg-gradient-to-br ${hue} text-white shadow-lg`
                      : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
            {/* Desktop rail */}
            <nav className="hidden rounded-3xl border border-white/10 bg-slate-900/40 p-2 backdrop-blur-xl lg:block">
              {TABS.map(({ k, label, icon: Icon, hue }) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`group relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium transition-all ${
                    tab === k ? "bg-white/5 text-white" : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
                  }`}
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${hue} ${tab === k ? "shadow-lg" : "opacity-70 group-hover:opacity-100"}`}>
                    <Icon className="h-4 w-4 text-white" />
                  </span>
                  <span className="flex-1 truncate">{label}</span>
                  {tab === k && <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_10px] shadow-amber-400" />}
                </button>
              ))}
              <Link
                to="/admin/feedback"
                className="mt-2 flex items-center gap-3 rounded-2xl border border-white/5 bg-gradient-to-br from-amber-500/10 to-transparent px-3 py-2.5 text-sm text-slate-300 transition-all hover:from-amber-500/20"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                  <MessageSquare className="h-4 w-4" />
                </span>
                <span className="flex-1">ফিডব্যাক ম্যানেজমেন্ট</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
              </Link>
            </nav>
          </aside>

          {/* Content panel */}
          <section className="min-w-0">
            {/* Section header */}
            <div className="mb-4 flex items-center gap-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${activeTab.hue} shadow-lg`}>
                <activeTab.icon className="h-5 w-5 text-white" />
              </span>
              <h2 className="text-lg font-bold text-white sm:text-xl">{activeTab.label}</h2>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
                <Activity className="h-3 w-3 text-emerald-400" /> Live
              </span>
            </div>

            {tab === "overview" && (
              <PanelCard><AdminOverview /></PanelCard>
            )}
            {tab === "content" && (
              <PanelCard><ContentBrowser /></PanelCard>
            )}
            {tab === "recharge" && (
              <PanelCard><RechargeRequests /></PanelCard>
            )}
            {tab === "wallet" && (
              <PanelCard><WalletConsole /></PanelCard>
            )}
            {tab === "audit" && (
              <PanelCard><AuditLogFeed /></PanelCard>
            )}
            {tab === "services" && (
              <PanelCard><GovServicesAdmin /></PanelCard>
            )}
            {tab === "settings" && (
              <PanelCard><HolidaySettings /></PanelCard>
            )}

            {tab === "users" && (
              <PanelCard>
                {/* Filters */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="নাম, ইমেইল, ফোন বা রেফারেন্সে সার্চ…"
                      className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/60 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition-colors focus:border-amber-500"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="h-11 rounded-xl border border-white/10 bg-slate-950/60 px-3 text-sm text-slate-100 outline-none focus:border-amber-500"
                  >
                    <option value="all">সব স্ট্যাটাস</option>
                    <option value="pending">অপেক্ষমাণ</option>
                    <option value="approved">অনুমোদিত</option>
                    <option value="rejected">প্রত্যাখ্যাত</option>
                    <option value="banned">ব্যানড</option>
                  </select>
                  <select
                    value={methodFilter}
                    onChange={(e) => setMethodFilter(e.target.value)}
                    className="h-11 rounded-xl border border-white/10 bg-slate-950/60 px-3 text-sm text-slate-100 outline-none focus:border-amber-500"
                  >
                    <option value="all">সব পেমেন্ট মাধ্যম</option>
                    {methods.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>

                <div className="mt-3 text-xs text-slate-400">
                  মোট {sorted.length.toLocaleString("bn-BD")} জন · পৃষ্ঠা {page}/{totalPages}
                </div>

                {/* Desktop table */}
                <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-white/10 md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 text-xs uppercase text-slate-400">
                      <tr>
                        <Th label="নাম" k="full_name" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="ইমেইল" k="email" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="স্ট্যাটাস" k="status" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="পেমেন্ট" k="payment_method" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <Th label="জমা" k="submitted_at" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                        <th className="px-3 py-2.5 text-right">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {loading ? (
                        <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></td></tr>
                      ) : pageRows.length === 0 ? (
                        <tr><td colSpan={6} className="p-8 text-center text-slate-400">কোনো ইউজার পাওয়া যায়নি।</td></tr>
                      ) : (
                        pageRows.map((p) => (
                          <tr key={p.id} className="bg-slate-950/30 transition-colors hover:bg-white/[0.03]">
                            <td className="px-3 py-3 align-top">
                              <div className="flex items-center gap-2">
                                <Avatar name={p.full_name || p.email || "?"} />
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-white">{p.full_name || "—"}</div>
                                  <div className="text-[11px] text-slate-500">📞 {p.phone || "—"}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 align-top text-slate-300">{p.email}</td>
                            <td className="px-3 py-3 align-top"><StatusBadge status={p.status} /></td>
                            <td className="px-3 py-3 align-top">
                              <div className="text-slate-200">{p.payment_method || "—"}</div>
                              <code className="text-[11px] text-amber-300">{p.payment_reference || ""}</code>
                            </td>
                            <td className="px-3 py-3 align-top text-[11px] text-slate-400">
                              {p.submitted_at ? new Date(p.submitted_at).toLocaleString("bn-BD") : "—"}
                            </td>
                            <td className="px-3 py-3 align-top">
                              <UserActions p={p} busyId={busyId} viewProof={viewProof} askConfirm={askConfirm} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="mt-4 grid gap-3 md:hidden">
                  {loading ? (
                    <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-amber-400" /></div>
                  ) : pageRows.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-sm text-slate-400">
                      কোনো ইউজার পাওয়া যায়নি।
                    </div>
                  ) : (
                    pageRows.map((p) => (
                      <div key={p.id} className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur">
                        <div className="flex items-start gap-3">
                          <Avatar name={p.full_name || p.email || "?"} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="truncate font-semibold text-white">{p.full_name || "—"}</div>
                              <StatusBadge status={p.status} />
                            </div>
                            <div className="truncate text-xs text-slate-400">{p.email}</div>
                            <div className="mt-1 text-[11px] text-slate-500">📞 {p.phone || "—"}</div>
                            {p.payment_method && (
                              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300">
                                {p.payment_method} · <code>{p.payment_reference}</code>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-white/5 pt-3">
                          <UserActions p={p} busyId={busyId} viewProof={viewProof} askConfirm={askConfirm} />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> পূর্ববর্তী
                    </button>
                    <div className="text-xs text-slate-400">পৃষ্ঠা {page} / {totalPages}</div>
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      পরবর্তী <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </PanelCard>
            )}
          </section>
        </div>

        {preview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setPreview(null)}>
            <div className="max-h-full max-w-3xl overflow-auto rounded-2xl border border-white/10 bg-slate-900 p-2">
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
    </div>
  );
}

function PanelCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-4 shadow-xl backdrop-blur-xl sm:p-6">
      {children}
    </div>
  );
}

function StatCard({
  icon: Icon, label, value, grad, pulse,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; grad: string; pulse?: boolean }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur-xl transition-all hover:border-white/20 hover:shadow-lg sm:p-5">
      <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br ${grad} opacity-20 blur-2xl transition-opacity group-hover:opacity-40`} />
      <div className="relative">
        <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${grad} shadow-md`}>
          <Icon className="h-4 w-4 text-white" />
          {pulse && <span className="absolute right-0 top-0 h-2 w-2 animate-ping rounded-full bg-amber-300" />}
        </div>
        <div className="mt-3 text-[11px] uppercase tracking-wide text-slate-400">{label}</div>
        <div className="mt-0.5 text-2xl font-bold text-white sm:text-3xl">{value.toLocaleString("bn-BD")}</div>
      </div>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const init = name.trim().slice(0, 1).toUpperCase() || "?";
  const hues = ["from-blue-500 to-indigo-600", "from-emerald-500 to-teal-600", "from-fuchsia-500 to-purple-600", "from-amber-500 to-orange-600", "from-rose-500 to-pink-600"];
  const idx = name.charCodeAt(0) % hues.length;
  return (
    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${hues[idx]} text-sm font-bold text-white shadow-md`}>
      {init}
    </div>
  );
}

function UserActions({
  p, busyId, viewProof, askConfirm,
}: {
  p: Profile;
  busyId: string | null;
  viewProof: (p: Profile) => void;
  askConfirm: (k: ActionKind, p: Profile) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Link
        to="/admin/$userId"
        params={{ userId: p.user_id }}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-500/15 px-2 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
        title="ইউজার ওয়ার্কস্পেস — সকল ডেটা এডিট/মুছুন"
      >
        <Briefcase className="h-3.5 w-3.5" /> ওয়ার্কস্পেস
      </Link>
      {p.payment_screenshot_url && (
        <IconBtn onClick={() => viewProof(p)} title="স্ক্রিনশট"><Eye className="h-3.5 w-3.5" /></IconBtn>
      )}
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
      <button onClick={() => onClick(k)} className={`inline-flex items-center gap-1 hover:text-amber-400 ${active ? "text-amber-400" : ""}`}>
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
    tone === "success" ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 hover:opacity-90 shadow-md shadow-emerald-500/30"
    : tone === "danger" ? "bg-gradient-to-br from-red-500 to-rose-600 text-white hover:opacity-90 shadow-md shadow-red-500/30"
    : "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10";
  return (
    <button title={title} onClick={onClick} disabled={disabled}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-all ${cls} disabled:opacity-50`}>
      {children}
    </button>
  );
}

function StatusBadge({ status }: { status: AccountStatus }) {
  const map: Record<AccountStatus, { label: string; cls: string }> = {
    pending: { label: "অপেক্ষমাণ", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
    approved: { label: "অনুমোদিত", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
    rejected: { label: "প্রত্যাখ্যাত", cls: "bg-red-500/15 text-red-300 border-red-500/30" },
    banned: { label: "ব্যানড", cls: "bg-slate-500/20 text-slate-300 border-slate-500/40" },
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
    approved: { title: "অনুমোদন নিশ্চিত করুন", desc: "এই ইউজারকে অনুমোদন দেওয়া হবে এবং সম্পূর্ণ অ্যাক্সেস পাবেন।", btn: "অনুমোদন করুন", tone: "bg-gradient-to-r from-emerald-400 to-emerald-600 text-slate-950" },
    rejected: { title: "প্রত্যাখ্যান নিশ্চিত করুন", desc: "এই ইউজারের আবেদন প্রত্যাখ্যাত হবে।", btn: "প্রত্যাখ্যান করুন", tone: "bg-gradient-to-r from-red-500 to-rose-600 text-white" },
    banned: { title: "ব্যান নিশ্চিত করুন", desc: "এই ইউজারের সমস্ত অ্যাক্সেস বন্ধ হয়ে যাবে।", btn: "ব্যান করুন", tone: "bg-gradient-to-r from-red-500 to-rose-600 text-white" },
    unban: { title: "আনব্যান নিশ্চিত করুন", desc: "ইউজার পুনরায় অ্যাক্সেস ফিরে পাবেন।", btn: "আনব্যান করুন", tone: "bg-gradient-to-r from-emerald-400 to-emerald-600 text-slate-950" },
  };
  const m = meta[action.kind];
  const showNotes = action.kind === "rejected" || action.kind === "banned";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onCancel}>
      <div
        className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold text-white">{m.title}</h3>
            <p className="mt-1 text-sm text-slate-400">{m.desc}</p>
            <div className="mt-3 rounded-xl border border-white/10 bg-slate-950 p-3 text-xs">
              <div className="font-semibold text-white">{action.profile.full_name || "(নাম নেই)"}</div>
              <div className="text-slate-400">{action.profile.email}</div>
            </div>
            {showNotes && (
              <div className="mt-3">
                <label className="text-xs text-slate-400">কারণ {action.kind === "rejected" ? "(ঐচ্ছিক)" : ""}</label>
                <textarea
                  value={notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  rows={2}
                  placeholder="ইউজার এই কারণটি দেখতে পারবেন"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 p-2 text-sm text-slate-100 outline-none focus:border-amber-500"
                />
              </div>
            )}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            বাতিল
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold shadow-lg disabled:opacity-50 ${m.tone}`}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {m.btn}
          </button>
        </div>
      </div>
    </div>
  );
}
