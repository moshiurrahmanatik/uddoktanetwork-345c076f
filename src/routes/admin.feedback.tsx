import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { ArrowLeft, MessageSquare, Search, Filter, Check, Trash2, Loader2, Bug, Lightbulb, HelpCircle, MessageCircle, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { confirm as confirmDlg } from "@/components/ConfirmDialog";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/admin/feedback")({
  head: () => ({ meta: [{ title: "ফিডব্যাক ম্যানেজমেন্ট — সুপার এডমিন" }] }),
  component: FeedbackAdminPage,
});

type Feedback = {
  id: string;
  user_id: string | null;
  email: string | null;
  category: "bug" | "feature" | "question" | "general" | "other";
  subject: string;
  message: string;
  page_url: string | null;
  user_agent: string | null;
  status: "open" | "in_progress" | "resolved";
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
};

const CATEGORY_META: Record<Feedback["category"], { label: string; icon: typeof Bug; color: string }> = {
  bug: { label: "বাগ", icon: Bug, color: "text-destructive bg-destructive/10" },
  feature: { label: "ফিচার", icon: Lightbulb, color: "text-warning bg-warning/15" },
  question: { label: "প্রশ্ন", icon: HelpCircle, color: "text-primary bg-primary/10" },
  general: { label: "সাধারণ", icon: MessageCircle, color: "text-muted-foreground bg-muted" },
  other: { label: "অন্যান্য", icon: MessageSquare, color: "text-muted-foreground bg-muted" },
};

const STATUS_META: Record<Feedback["status"], { label: string; color: string }> = {
  open: { label: "নতুন", color: "bg-primary/15 text-primary" },
  in_progress: { label: "চলমান", color: "bg-warning/15 text-warning" },
  resolved: { label: "সমাধান", color: "bg-success/15 text-success" },
};

function FeedbackAdminPage() {
  const { isAdmin, loading: pLoading } = useProfile();
  const [items, setItems] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | Feedback["status"]>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | Feedback["category"]>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("feedback")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error("লোড করতে সমস্যা হয়েছে");
    setItems((data as Feedback[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (!pLoading && isAdmin) load(); }, [pLoading, isAdmin, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((f) => {
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      if (categoryFilter !== "all" && f.category !== categoryFilter) return false;
      if (q && !`${f.subject} ${f.message} ${f.email ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, search, statusFilter, categoryFilter]);

  const counts = useMemo(() => ({
    total: items.length,
    open: items.filter((f) => f.status === "open").length,
    in_progress: items.filter((f) => f.status === "in_progress").length,
    resolved: items.filter((f) => f.status === "resolved").length,
  }), [items]);

  const updateStatus = async (id: string, status: Feedback["status"]) => {
    setBusyId(id);
    const { error } = await supabase.from("feedback").update({ status }).eq("id", id);
    setBusyId(null);
    if (error) { toast.error("আপডেট ব্যর্থ"); return; }
    setItems((arr) => arr.map((f) => (f.id === id ? { ...f, status } : f)));
    toast.success("স্ট্যাটাস আপডেট হয়েছে");
  };

  const updateNotes = async (id: string, admin_notes: string) => {
    const { error } = await supabase.from("feedback").update({ admin_notes }).eq("id", id);
    if (error) { toast.error("নোট সেভ ব্যর্থ"); return; }
    setItems((arr) => arr.map((f) => (f.id === id ? { ...f, admin_notes } : f)));
    toast.success("নোট সেভ হয়েছে");
  };

  const remove = async (id: string) => {
    if (!(await confirmDlg({ title: "এই ফিডব্যাকটি ডিলিট করবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    setBusyId(id);
    const { error } = await supabase.from("feedback").delete().eq("id", id);
    setBusyId(null);
    if (error) { toast.error("ডিলিট ব্যর্থ"); return; }
    setItems((arr) => arr.filter((f) => f.id !== id));
    toast.success("ডিলিট হয়েছে");
  };

  if (pLoading) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-center">
        <div>
          <h1 className="text-xl font-bold">অ্যাক্সেস নেই</h1>
          <p className="mt-1 text-sm text-muted-foreground">এই পেজটি শুধু অ্যাডমিনদের জন্য।</p>
          <Link to="/" className="mt-4 inline-block text-sm font-medium text-primary">হোমে ফিরে যান</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> অ্যাডমিন প্যানেল
        </Link>

        <div className="mt-2 mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">ফিডব্যাক ম্যানেজমেন্ট</h1>
            <p className="text-sm text-muted-foreground">ইউজার মতামত দেখুন ও স্ট্যাটাস আপডেট করুন</p>
          </div>
        </div>

        {/* Stats */}
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="মোট" value={counts.total} />
          <StatCard label="নতুন" value={counts.open} tone="primary" />
          <StatCard label="চলমান" value={counts.in_progress} tone="warning" />
          <StatCard label="সমাধান" value={counts.resolved} tone="success" />
        </div>

        {/* Filters */}
        <div className="mb-4 grid gap-2 rounded-2xl border border-border bg-card p-3 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="বিষয়, বার্তা বা ইমেইল খুঁজুন..."
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none"
          >
            <option value="all">সব স্ট্যাটাস</option>
            <option value="open">নতুন</option>
            <option value="in_progress">চলমান</option>
            <option value="resolved">সমাধান</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none"
          >
            <option value="all">সব ক্যাটাগরি</option>
            <option value="bug">বাগ</option>
            <option value="feature">ফিচার</option>
            <option value="question">প্রশ্ন</option>
            <option value="general">সাধারণ</option>
            <option value="other">অন্যান্য</option>
          </select>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
            <Filter className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">কোনো ফিডব্যাক পাওয়া যায়নি</p>
            <p className="text-xs text-muted-foreground">ফিল্টার পরিবর্তন করে দেখুন</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((f) => (
              <FeedbackRow
                key={f.id}
                f={f}
                expanded={expanded === f.id}
                onToggle={() => setExpanded(expanded === f.id ? null : f.id)}
                busy={busyId === f.id}
                onStatus={(s) => updateStatus(f.id, s)}
                onNotes={(n) => updateNotes(f.id, n)}
                onDelete={() => remove(f.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "primary" | "warning" | "success" }) {
  const cls =
    tone === "primary" ? "border-primary/30 bg-primary/5" :
    tone === "warning" ? "border-warning/30 bg-warning/5" :
    tone === "success" ? "border-success/30 bg-success/5" :
    "border-border bg-card";
  return (
    <div className={`rounded-xl border px-4 py-3 ${cls}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

function FeedbackRow({
  f, expanded, onToggle, busy, onStatus, onNotes, onDelete,
}: {
  f: Feedback;
  expanded: boolean;
  onToggle: () => void;
  busy: boolean;
  onStatus: (s: Feedback["status"]) => void;
  onNotes: (n: string) => void;
  onDelete: () => void;
}) {
  const cat = CATEGORY_META[f.category];
  const st = STATUS_META[f.status];
  const [notes, setNotes] = useState(f.admin_notes ?? "");

  return (
    <div className="rounded-xl border border-border bg-card transition-all hover:border-primary/30">
      <button
        onClick={onToggle}
        className="flex w-full items-start gap-3 p-4 text-left"
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cat.color}`}>
          <cat.icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold">{f.subject}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${st.color}`}>{st.label}</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{cat.label}</span>
          </div>
          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{f.message}</p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
            <span>{formatBnDateTime(f.created_at)}</span>
            {f.email && <span>• {f.email}</span>}
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border p-4 animate-fade-in">
          <div className="mb-3">
            <div className="text-xs font-semibold text-muted-foreground">বার্তা</div>
            <p className="mt-1 whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-sm">{f.message}</p>
          </div>

          {f.page_url && (
            <div className="mb-3 text-xs">
              <span className="font-semibold text-muted-foreground">পেজ: </span>
              <a href={f.page_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                {f.page_url} <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          <div className="mb-3">
            <label className="text-xs font-semibold text-muted-foreground">অ্যাডমিন নোট</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="অভ্যন্তরীণ নোট..."
              className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {notes !== (f.admin_notes ?? "") && (
              <Button size="sm" variant="outline" className="mt-2" onClick={() => onNotes(notes)}>
                নোট সেভ করুন
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(["open", "in_progress", "resolved"] as Feedback["status"][]).map((s) => (
              <Button
                key={s}
                size="sm"
                variant={f.status === s ? "default" : "outline"}
                disabled={busy || f.status === s}
                onClick={() => onStatus(s)}
              >
                {s === "resolved" && <Check className="h-3.5 w-3.5" />}
                {STATUS_META[s].label}
              </Button>
            ))}
            <Button size="sm" variant="outline" className="ml-auto text-destructive hover:bg-destructive/10" disabled={busy} onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" /> ডিলিট
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
