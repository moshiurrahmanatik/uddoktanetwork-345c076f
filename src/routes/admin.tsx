import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  ArrowLeft, Check, X, Ban, Eye, RotateCcw, Loader2, ShieldCheck,
  Users as UsersIcon, Database, FileSpreadsheet, LogOut, Crown,
  Search, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, AlertTriangle,
  MessageSquare, ExternalLink, LayoutDashboard, FolderTree, Settings as SettingsIcon, Globe,
} from "lucide-react";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { ContentBrowser } from "@/components/admin/ContentBrowser";
import { RechargeRequests } from "@/components/admin/RechargeRequests";
import { HolidaySettings } from "@/components/admin/HolidaySettings";
import { GovServicesAdmin } from "@/components/admin/GovServicesAdmin";
import { Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, type Profile, type AccountStatus } from "@/hooks/use-profile";
import { signOut } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "সুপার এডমিন প্যানেল" }] }),
  component: AdminPage,
});

type Stats = { users: number; pending: number; uploads: number; records: number };
type SortKey = "full_name" | "email" | "status" | "payment_method" | "submitted_at";
type SortDir = "asc" | "desc";
type ActionKind = "approved" | "rejected" | "banned" | "unban";

const PAGE_SIZE = 10;

function AdminPage() {
  const { isAdmin, loading: pLoading, user } = useProfile();
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [stats, setStats] = useState<Stats>({ users: 0, pending: 0, uploads: 0, records: 0 });

  // Filters / search
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AccountStatus>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");

  // Sort & pagination
  const [sortKey, setSortKey] = useState<SortKey>("submitted_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<"users" | "overview" | "content" | "recharge" | "settings" | "services">("users");

  // Confirmation modal
  const [confirmAction, setConfirmAction] = useState<{
    kind: ActionKind; profile: Profile; notes?: string;
  } | null>(null);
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
    if (isAdmin) {
      load();
      loadStats();
    }
  }, [isAdmin, load, loadStats]);

  const methods = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.payment_method && set.add(r.payment_method));
    return Array.from(set).sort();
  }, [rows]);

  // Filter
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

  // Sort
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

  // Pagination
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
        status,
        notes,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user?.id ?? null,
      })
      .eq("id", p.id);
    setBusyId(null);
    setConfirmAction(null);
    setConfirmNotes("");
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("স্ট্যাটাস আপডেট হয়েছে");
      load();
      loadStats();
    }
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
      <div className="flex min-h-[60vh] items-center justify-center bg-slate-950">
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

  return (
    <div className="-mx-4 -my-6 min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:-my-10 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 p-5 shadow-2xl">
          <div>
            <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-400">
              <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
            </Link>
            <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold text-white">
              <Crown className="h-6 w-6 text-amber-400" /> সুপার এডমিন প্যানেল
            </h1>
            <p className="text-xs text-slate-400">সম্পূর্ণ সিস্টেম নিয়ন্ত্রণ ও ব্যবস্থাপনা</p>
          </div>
          <button
            onClick={() => signOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 hover:bg-slate-700"
          >
            <LogOut className="h-3.5 w-3.5" /> লগআউট
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={<UsersIcon className="h-4 w-4" />} label="মোট ইউজার" value={stats.users} accent="from-blue-500/20 to-blue-500/5 text-blue-300" />
          <Stat icon={<ShieldCheck className="h-4 w-4" />} label="অপেক্ষমাণ" value={stats.pending} accent="from-amber-500/20 to-amber-500/5 text-amber-300" />
          <Stat icon={<FileSpreadsheet className="h-4 w-4" />} label="মোট আপলোড" value={stats.uploads} accent="from-emerald-500/20 to-emerald-500/5 text-emerald-300" />
          <Stat icon={<Database className="h-4 w-4" />} label="মোট রেকর্ড" value={stats.records} accent="from-purple-500/20 to-purple-500/5 text-purple-300" />
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            to="/admin/feedback"
            className="group flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-amber-400/40 hover:bg-slate-800/60"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-white">ফিডব্যাক ম্যানেজমেন্ট</div>
              <div className="text-xs text-slate-400">ইউজার রিপোর্ট ও মতামত পর্যালোচনা করুন</div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-1 group-hover:text-amber-400" />
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/40 p-1.5">
          {([
            { k: "users", label: "ইউজার ম্যানেজমেন্ট", icon: <UsersIcon className="h-4 w-4" /> },
            { k: "overview", label: "সিস্টেম ওভারভিউ", icon: <LayoutDashboard className="h-4 w-4" /> },
            { k: "content", label: "কন্টেন্ট ব্রাউজার", icon: <FolderTree className="h-4 w-4" /> },
            { k: "recharge", label: "রিচার্জ অনুমোদন", icon: <Wallet className="h-4 w-4" /> },
            { k: "services", label: "সরকারি সেবা", icon: <Globe className="h-4 w-4" /> },
            { k: "settings", label: "সেটিংস", icon: <SettingsIcon className="h-4 w-4" /> },
          ] as const).map(({ k, label, icon }) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                tab === k ? "bg-amber-500/20 text-amber-300" : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <AdminOverview />
          </div>
        )}

        {tab === "content" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <ContentBrowser />
          </div>
        )}

        {tab === "recharge" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <RechargeRequests />
          </div>
        )}

        {tab === "services" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <GovServicesAdmin />
          </div>
        )}

        {tab === "settings" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <HolidaySettings />
          </div>
        )}

        {tab === "users" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম, ইমেইল, ফোন বা রেফারেন্সে সার্চ…"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none focus:border-amber-500"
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
              className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none focus:border-amber-500"
            >
              <option value="all">সব পেমেন্ট মাধ্যম</option>
              {methods.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div className="mt-3 text-xs text-slate-400">
            মোট {sorted.length.toLocaleString("bn-BD")} জন · পৃষ্ঠা {page}/{totalPages}
          </div>

          {/* Table */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-xs uppercase text-slate-400">
                <tr>
                  <Th label="নাম" k="full_name" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                  <Th label="ইমেইল" k="email" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                  <Th label="স্ট্যাটাস" k="status" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                  <Th label="পেমেন্ট" k="payment_method" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                  <Th label="জমা" k="submitted_at" sortKey={sortKey} sortDir={sortDir} onClick={toggleSort} />
                  <th className="px-3 py-2 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {loading ? (
                  <tr><td colSpan={6} className="p-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></td></tr>
                ) : pageRows.length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">কোনো ইউজার পাওয়া যায়নি।</td></tr>
                ) : (
                  pageRows.map((p) => (
                    <tr key={p.id} className="bg-slate-950/40 hover:bg-slate-900/60">
                      <td className="px-3 py-2.5 align-top">
                        <div className="font-semibold text-white">{p.full_name || "—"}</div>
                        <div className="text-[11px] text-slate-500">📞 {p.phone || "—"}</div>
                      </td>
                      <td className="px-3 py-2.5 align-top text-slate-300">{p.email}</td>
                      <td className="px-3 py-2.5 align-top"><StatusBadge status={p.status} /></td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="text-slate-200">{p.payment_method || "—"}</div>
                        <code className="text-[11px] text-amber-300">{p.payment_reference || ""}</code>
                      </td>
                      <td className="px-3 py-2.5 align-top text-[11px] text-slate-400">
                        {p.submitted_at ? new Date(p.submitted_at).toLocaleString("bn-BD") : "—"}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link
                            to="/admin/$userId"
                            params={{ userId: p.user_id }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                            title="বিস্তারিত / এডিট"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          {p.payment_screenshot_url && (
                            <IconBtn onClick={() => viewProof(p)} title="স্ক্রিনশট"><Eye className="h-3.5 w-3.5" /></IconBtn>
                          )}
                          {p.status !== "approved" && (
                            <IconBtn
                              tone="success"
                              disabled={busyId === p.id}
                              onClick={() => askConfirm("approved", p)}
                              title="অনুমোদন"
                            ><Check className="h-3.5 w-3.5" /></IconBtn>
                          )}
                          {p.status !== "rejected" && p.status !== "banned" && (
                            <IconBtn
                              disabled={busyId === p.id}
                              onClick={() => askConfirm("rejected", p)}
                              title="প্রত্যাখ্যান"
                            ><X className="h-3.5 w-3.5" /></IconBtn>
                          )}
                          {p.status === "approved" && (
                            <IconBtn
                              tone="danger"
                              disabled={busyId === p.id}
                              onClick={() => askConfirm("banned", p)}
                              title="ব্যান"
                            ><Ban className="h-3.5 w-3.5" /></IconBtn>
                          )}
                          {p.status === "banned" && (
                            <IconBtn
                              disabled={busyId === p.id}
                              onClick={() => askConfirm("unban", p)}
                              title="আনব্যান"
                            ><RotateCcw className="h-3.5 w-3.5" /></IconBtn>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> পূর্ববর্তী
              </button>
              <div className="text-xs text-slate-400">পৃষ্ঠা {page} / {totalPages}</div>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                পরবর্তী <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
        )}

        {/* Screenshot preview */}
        {preview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setPreview(null)}>
            <div className="max-h-full max-w-3xl overflow-auto rounded-xl bg-slate-900 p-2">
              <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-auto rounded" />
            </div>
          </div>
        )}

        {/* Confirmation modal */}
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

function Th({ label, k, sortKey, sortDir, onClick }: {
  label: string; k: SortKey; sortKey: SortKey; sortDir: SortDir; onClick: (k: SortKey) => void;
}) {
  const active = sortKey === k;
  const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className="px-3 py-2">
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
    tone === "success" ? "bg-emerald-500 text-slate-950 hover:opacity-90"
    : tone === "danger" ? "bg-red-500 text-white hover:opacity-90"
    : "border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700";
  return (
    <button title={title} onClick={onClick} disabled={disabled}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${cls} disabled:opacity-50`}>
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

function Stat({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: number; accent: string }) {
  return (
    <div className={`rounded-2xl border border-slate-800 bg-gradient-to-br ${accent} p-4`}>
      <div className="flex items-center gap-1.5 text-xs opacity-80">{icon} {label}</div>
      <div className="mt-1 text-2xl font-bold text-white">{value.toLocaleString("bn-BD")}</div>
    </div>
  );
}

function ConfirmModal({
  action, notes, onNotesChange, busy, onCancel, onConfirm,
}: {
  action: { kind: ActionKind; profile: Profile };
  notes: string; onNotesChange: (v: string) => void;
  busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const meta: Record<ActionKind, { title: string; desc: string; btn: string; tone: string }> = {
    approved: { title: "অনুমোদন নিশ্চিত করুন", desc: "এই ইউজারকে অনুমোদন দেওয়া হবে এবং সম্পূর্ণ অ্যাক্সেস পাবেন।", btn: "অনুমোদন করুন", tone: "bg-emerald-500 text-slate-950" },
    rejected: { title: "প্রত্যাখ্যান নিশ্চিত করুন", desc: "এই ইউজারের আবেদন প্রত্যাখ্যাত হবে।", btn: "প্রত্যাখ্যান করুন", tone: "bg-red-500 text-white" },
    banned: { title: "ব্যান নিশ্চিত করুন", desc: "এই ইউজারের সমস্ত অ্যাক্সেস বন্ধ হয়ে যাবে।", btn: "ব্যান করুন", tone: "bg-red-500 text-white" },
    unban: { title: "আনব্যান নিশ্চিত করুন", desc: "ইউজার পুনরায় অ্যাক্সেস ফিরে পাবেন।", btn: "আনব্যান করুন", tone: "bg-emerald-500 text-slate-950" },
  };
  const m = meta[action.kind];
  const showNotes = action.kind === "rejected" || action.kind === "banned";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onCancel}>
      <div
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold text-white">{m.title}</h3>
            <p className="mt-1 text-sm text-slate-400">{m.desc}</p>
            <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs">
              <div className="text-white font-semibold">{action.profile.full_name || "(নাম নেই)"}</div>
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
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100 outline-none focus:border-amber-500"
                />
              </div>
            )}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          >
            বাতিল
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex items-center gap-1 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 ${m.tone}`}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {m.btn}
          </button>
        </div>
      </div>
    </div>
  );
}
