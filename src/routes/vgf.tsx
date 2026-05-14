import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { FileText, Plus, Search, Filter, Users, CheckCircle2, FileEdit, Eye, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/RequireAuth";
import { PageSpinner } from "@/components/RouteLoader";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import {
  STATUS_LABELS, STATUS_TONE, toBn,
  type VgfProgram, type ProgramStatus,
} from "@/lib/vgf";
import { toast } from "sonner";

export const Route = createFileRoute("/vgf")({
  head: () => ({
    meta: [
      { title: "ভি.জি.এফ (VGF) কর্মসূচি ব্যবস্থাপনা" },
      { name: "description", content: "ঈদ উৎসব উপলক্ষে সরকারি ত্রাণ সামগ্রী বিতরণ কর্মসূচি পরিচালনা করুন।" },
      { property: "og:title", content: "ভি.জি.এফ (VGF) কর্মসূচি ব্যবস্থাপনা" },
      { property: "og:description", content: "সরকারি ত্রাণ সামগ্রী বিতরণ কর্মসূচি পরিচালনা।" },
      { property: "og:url", content: "https://uddoktamanagement.lovable.app/vgf" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktamanagement.lovable.app/vgf" }],
  }),
  component: () => <RequireAuth><VgfPage /></RequireAuth>,
});

type Stats = { total: number; distributed: number };

function VgfPage() {
  const { user } = useAuth();
  const { isAdmin } = useProfile();
  const [programs, setPrograms] = useState<VgfProgram[]>([]);
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = usePersistentState<string>("vgf.query", "");
  const [statusFilter, setStatusFilter] = usePersistentState<"all" | ProgramStatus>("vgf.statusFilter", "all");

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const q = supabase.from("vgf_programs").select("*").order("created_at", { ascending: false });
      const { data, error } = isAdmin ? await q : await q.eq("user_id", user.id);
      if (error) { toast.error(error.message); setLoading(false); return; }
      const list = (data ?? []) as VgfProgram[];
      setPrograms(list);

      if (list.length) {
        const ids = list.map((p) => p.id);
        const { data: bens } = await supabase
          .from("vgf_beneficiaries")
          .select("program_id, distributed")
          .in("program_id", ids);
        const map: Record<string, Stats> = {};
        (bens ?? []).forEach((b: any) => {
          const s = (map[b.program_id] ??= { total: 0, distributed: 0 });
          s.total++;
          if (b.distributed) s.distributed++;
        });
        setStats(map);
      }
      setLoading(false);
    })();
  }, [user, isAdmin]);

  const counts = useMemo(() => {
    const c = { total: programs.length, draft: 0, active: 0, completed: 0 };
    programs.forEach((p) => { c[p.status]++; });
    return c;
  }, [programs]);

  const filtered = useMemo(() => {
    return programs.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (query) {
        const q = query.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !(p.fiscal_year ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [programs, query, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="hero-mesh relative rounded-3xl p-6 shadow-glow sm:p-8">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-foreground/15 backdrop-blur">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">ভি.জি.এফ (VGF) কর্মসূচি</h1>
              <p className="text-sm opacity-90">ঈদ উৎসব উপলক্ষে সরকারি ত্রাণ সামগ্রী বিতরণ কর্মসূচি পরিচালনা করুন</p>
            </div>
          </div>
          <Link
            to="/vgf/new"
            className="inline-flex items-center gap-2 rounded-xl bg-primary-foreground/15 px-4 py-2.5 text-sm font-semibold backdrop-blur transition hover:bg-primary-foreground/25"
          >
            <Plus className="h-4 w-4" /> নতুন কর্মসূচি
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="মোট কর্মসূচি" value={counts.total} icon={<FileText className="h-5 w-5" />} tone="primary" />
        <StatCard label="সক্রিয়" value={counts.active} icon={<Users className="h-5 w-5" />} tone="success" />
        <StatCard label="খসড়া" value={counts.draft} icon={<FileEdit className="h-5 w-5" />} tone="muted" />
        <StatCard label="সমাপ্ত" value={counts.completed} icon={<CheckCircle2 className="h-5 w-5" />} tone="destructive" />
      </div>

      {/* List */}
      <div className="card-premium overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold">কর্মসূচির তালিকা</h2>
          <div className="flex gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="কর্মসূচি খুঁজুন..."
                className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="all">সব অবস্থা</option>
              <option value="draft">খসড়া</option>
              <option value="active">সক্রিয়</option>
              <option value="completed">সমাপ্ত</option>
            </select>
          </div>
        </div>

        {loading ? (
          <PageSpinner />
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <p className="mt-3 text-sm text-muted-foreground">
              {programs.length === 0 ? "এখনো কোনো কর্মসূচি তৈরি করা হয়নি" : "ফিল্টারে মিলে এমন কর্মসূচি নেই"}
            </p>
            {programs.length === 0 && (
              <Link to="/vgf/new" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                <Plus className="h-4 w-4" /> প্রথম কর্মসূচি তৈরি করুন
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">কর্মসূচির নাম</th>
                    <th className="px-4 py-3 text-left font-medium">অর্থবছর</th>
                    <th className="px-4 py-3 text-left font-medium">অবস্থা</th>
                    <th className="px-4 py-3 text-center font-medium">মোট সুবিধাভোগী</th>
                    <th className="px-4 py-3 text-center font-medium">বিতরণ হয়েছে</th>
                    <th className="px-4 py-3 text-center font-medium">বাকি</th>
                    <th className="px-4 py-3 text-center font-medium">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const s = stats[p.id] ?? { total: 0, distributed: 0 };
                    const remaining = s.total - s.distributed;
                    return (
                      <tr key={p.id} className="border-t border-border hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{p.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.fiscal_year || "—"}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[p.status]}`}>
                            {STATUS_LABELS[p.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-mono">{toBn(s.total)}</td>
                        <td className="px-4 py-3 text-center font-mono text-success">{toBn(s.distributed)}</td>
                        <td className="px-4 py-3 text-center font-mono text-warning">{toBn(remaining)}</td>
                        <td className="px-4 py-3 text-center">
                          <Link
                            to="/vgf/$programId"
                            params={{ programId: p.id }}
                            className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                          >
                            <Eye className="h-3.5 w-3.5" /> দেখুন
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-border md:hidden">
              {filtered.map((p) => {
                const s = stats[p.id] ?? { total: 0, distributed: 0 };
                const remaining = s.total - s.distributed;
                return (
                  <Link
                    key={p.id}
                    to="/vgf/$programId"
                    params={{ programId: p.id }}
                    className="block p-4 active:bg-muted/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.fiscal_year || "—"}</div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[p.status]}`}>
                        {STATUS_LABELS[p.status]}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-muted/40 p-2">
                        <div className="text-muted-foreground">মোট</div>
                        <div className="font-mono text-base font-semibold">{toBn(s.total)}</div>
                      </div>
                      <div className="rounded-lg bg-success/10 p-2">
                        <div className="text-success/80">বিতরণ</div>
                        <div className="font-mono text-base font-semibold text-success">{toBn(s.distributed)}</div>
                      </div>
                      <div className="rounded-lg bg-warning/10 p-2">
                        <div className="text-warning/80">বাকি</div>
                        <div className="font-mono text-base font-semibold text-warning">{toBn(remaining)}</div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-end text-xs text-primary">
                      বিস্তারিত <ArrowRight className="ml-1 h-3 w-3" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone: "primary" | "success" | "muted" | "destructive" }) {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    muted: "bg-muted text-muted-foreground",
    destructive: "bg-destructive/10 text-destructive",
  };
  return (
    <div className="stat-tile">
      <div className="relative z-10 flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="mt-1 font-mono text-2xl font-bold">{toBn(value)}</div>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}
