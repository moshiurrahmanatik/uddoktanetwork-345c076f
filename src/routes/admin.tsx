import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft, Check, X, Ban, Eye, RotateCcw, Loader2, ShieldCheck,
  Users as UsersIcon, Database, FileSpreadsheet, LogOut, Crown,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, type Profile, type AccountStatus } from "@/hooks/use-profile";
import { signOut } from "@/hooks/use-auth";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "সুপার এডমিন প্যানেল" }],
  }),
  component: AdminPage,
});

type Stats = { users: number; pending: number; uploads: number; records: number };

function AdminPage() {
  const { isAdmin, loading: pLoading, user } = useProfile();
  const [tab, setTab] = useState<AccountStatus>("pending");
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [stats, setStats] = useState<Stats>({ users: 0, pending: 0, uploads: 0, records: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("status", tab)
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    setRows((data as Profile[]) ?? []);
    setLoading(false);
  }, [tab]);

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

  const setStatus = async (p: Profile, status: AccountStatus, notes?: string) => {
    setBusyId(p.id);
    await supabase
      .from("profiles")
      .update({
        status,
        notes: notes ?? null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user?.id ?? null,
      })
      .eq("id", p.id);
    setBusyId(null);
    load();
    loadStats();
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

  const tabs: { v: AccountStatus; label: string }[] = [
    { v: "pending", label: "অপেক্ষমাণ" },
    { v: "approved", label: "অনুমোদিত" },
    { v: "rejected", label: "প্রত্যাখ্যাত" },
    { v: "banned", label: "ব্যানড" },
  ];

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

        {/* Tabs */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.v}
                onClick={() => setTab(t.v)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  tab === t.v
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-400">এই তালিকায় কোনো আবেদন নেই।</p>
          ) : (
            <div className="space-y-3">
              {rows.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-white">{p.full_name || "(নাম নেই)"}</div>
                      <div className="text-xs text-slate-400">{p.email}</div>
                      <div className="mt-1 text-xs text-slate-300">📞 {p.phone || "—"}</div>
                      <div className="mt-1 text-xs text-slate-300">
                        💳 <b>{p.payment_method || "—"}</b> · ref:{" "}
                        <code className="text-[11px] text-amber-300">{p.payment_reference || "—"}</code>
                      </div>
                      {p.submitted_at && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          জমা: {new Date(p.submitted_at).toLocaleString("bn-BD")}
                        </div>
                      )}
                      {p.notes && <div className="mt-1 text-xs text-amber-400">নোট: {p.notes}</div>}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {p.payment_screenshot_url && (
                        <button
                          onClick={() => viewProof(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5" /> স্ক্রিনশট
                        </button>
                      )}
                      {p.status !== "approved" && (
                        <button
                          disabled={busyId === p.id}
                          onClick={() => setStatus(p, "approved")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:opacity-90 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" /> অনুমোদন
                        </button>
                      )}
                      {p.status !== "rejected" && p.status !== "banned" && (
                        <button
                          disabled={busyId === p.id}
                          onClick={() => {
                            const n = prompt("প্রত্যাখ্যানের কারণ (ঐচ্ছিক):") ?? undefined;
                            setStatus(p, "rejected", n || undefined);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" /> প্রত্যাখ্যান
                        </button>
                      )}
                      {p.status === "approved" ? (
                        <button
                          disabled={busyId === p.id}
                          onClick={() => setStatus(p, "banned", "এডমিন ব্যান করেছেন")}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" /> ব্যান
                        </button>
                      ) : p.status === "banned" ? (
                        <button
                          disabled={busyId === p.id}
                          onClick={() => setStatus(p, "approved", null as any)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> আনব্যান
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {preview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setPreview(null)}
          >
            <div className="max-h-full max-w-3xl overflow-auto rounded-xl bg-slate-900 p-2">
              <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-auto rounded" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({
  icon, label, value, accent,
}: { icon: React.ReactNode; label: string; value: number; accent: string }) {
  return (
    <div className={`rounded-2xl border border-slate-800 bg-gradient-to-br ${accent} p-4`}>
      <div className="flex items-center gap-1.5 text-xs opacity-80">{icon} {label}</div>
      <div className="mt-1 text-2xl font-bold text-white">{value.toLocaleString("bn-BD")}</div>
    </div>
  );
}
