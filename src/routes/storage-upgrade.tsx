import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, HardDrive, Loader2, Send, CheckCircle2, XCircle, Clock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useStorageStatus, formatBytes } from "@/hooks/use-storage-quota";
import { RequireAuth } from "@/components/RequireAuth";
import { sendAdminAlert } from "@/lib/admin-alerts.functions";

export const Route = createFileRoute("/storage-upgrade")({
  head: () => ({ meta: [{ title: "স্টোরেজ আপগ্রেড — উদ্যোক্তা নেটওয়ার্ক" }] }),
  component: () => <RequireAuth><Page /></RequireAuth>,
});

type Req = {
  id: string; status: "pending" | "approved" | "rejected";
  current_used_bytes: number; current_limit_mb: number;
  requested_mb: number; approved_mb: number | null;
  reason: string | null; admin_notes: string | null;
  created_at: string; reviewed_at: string | null;
};

function Page() {
  const { user } = useAuth();
  const { status } = useStorageStatus();
  const [list, setList] = useState<Req[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [requestedMb, setRequestedMb] = useState<number>(200);
  const [reason, setReason] = useState("");

  const refresh = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("storage_upgrade_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setList((data as Req[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { refresh(); }, [user?.id]);

  // Auto-init requested MB from current limit
  useEffect(() => {
    if (status?.ok) setRequestedMb((v) => (v <= status.limit_mb ? status.limit_mb + 100 : v));
  }, [status?.ok, status?.limit_mb]);

  // Realtime: refresh when admin reviews
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`sur:${user.id}`)
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "storage_upgrade_requests", filter: `user_id=eq.${user.id}` },
        () => refresh()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  const hasPending = list.some((r) => r.status === "pending");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !status?.ok) return;
    if (hasPending) return toast.error("ইতিমধ্যে একটি অনুরোধ রিভিউয়ে আছে");
    if (requestedMb <= status.limit_mb) return toast.error(`বর্তমান সীমার (${status.limit_mb} MB) চেয়ে বেশি দিন`);
    if (requestedMb > 5000) return toast.error("সর্বোচ্চ ৫০০০ MB অনুরোধ করা যাবে");
    setSubmitting(true);
    const { data: inserted, error } = await supabase.from("storage_upgrade_requests").insert({
      user_id: user.id,
      current_used_bytes: status.used_bytes,
      current_limit_mb: status.limit_mb,
      requested_mb: requestedMb,
      reason: reason.trim() || null,
    }).select("id").single();
    setSubmitting(false);
    if (error) return toast.error(error.message);
    sendAdminAlert({ data: {
      kind: "storage_upgrade",
      title: "নতুন স্টোরেজ আপগ্রেড অনুরোধ",
      body: `বর্তমান সীমা: ${status.limit_mb} MB\nচাওয়া: ${requestedMb} MB\nইউজার: ${user.email ?? user.id}${reason.trim() ? `\nকারণ: ${reason.trim()}` : ""}`,
      link: "/admin",
      entityId: (inserted as any)?.id ?? null,
    }}).catch(() => {});
    toast.success("অনুরোধ পাঠানো হয়েছে");
    setReason("");
    refresh();
  };

  return (
    <div className="space-y-5">
      <Link to="/storage" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> স্টোরেজ
      </Link>

      <div className="rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 to-transparent p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/20 text-primary">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">বর্তমান সীমা</div>
            <div className="text-2xl font-bold">
              {status?.ok ? `${status.limit_mb} MB` : "—"}
            </div>
            {status?.ok && (
              <div className="text-[11px] text-muted-foreground">
                ব্যবহৃত: {formatBytes(status.used_bytes)} ({status.file_count} ফাইল)
              </div>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Send className="h-4 w-4 text-primary" /> নতুন আপগ্রেড অনুরোধ
        </h2>
        <div>
          <label className="mb-1 block text-xs font-medium">নতুন সীমা (MB)</label>
          <input
            type="number" min={(status?.limit_mb ?? 0) + 1} max={5000} required
            value={requestedMb} onChange={(e) => setRequestedMb(Number(e.target.value))}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            বর্তমান {status?.limit_mb ?? "—"} MB এর বেশি, সর্বোচ্চ ৫০০০ MB
          </p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">কারণ (ঐচ্ছিক)</label>
          <textarea
            value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))}
            rows={3} placeholder="কেন বেশি স্টোরেজ দরকার তা সংক্ষেপে লিখুন..."
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit" disabled={submitting || hasPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {hasPending ? "একটি অনুরোধ ইতিমধ্যে অপেক্ষমাণ" : "অনুরোধ পাঠান"}
        </button>
      </form>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-3 text-sm font-bold">আমার অনুরোধের ইতিহাস</h2>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : list.length === 0 ? (
          <p className="text-xs text-muted-foreground">কোনো অনুরোধ নেই।</p>
        ) : (
          <div className="space-y-2">
            {list.map((r) => (
              <div key={r.id} className="rounded-lg border border-border bg-background p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">
                    {r.current_limit_mb} MB → {r.approved_mb ?? r.requested_mb} MB
                  </div>
                  <Badge status={r.status} />
                </div>
                <div className="text-[10px] text-muted-foreground">
                  পাঠানো: {new Date(r.created_at).toLocaleString("bn-BD")}
                  {r.reviewed_at && <> • রিভিউ: {new Date(r.reviewed_at).toLocaleString("bn-BD")}</>}
                </div>
                {r.reason && <div className="text-[11px]">কারণ: {r.reason}</div>}
                {r.admin_notes && (
                  <div className={`text-[11px] ${r.status === "rejected" ? "text-destructive" : "text-muted-foreground"}`}>
                    এডমিন: {r.admin_notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Badge({ status }: { status: Req["status"] }) {
  if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-500"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>;
  if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-1 text-[10px] font-semibold text-destructive"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-[10px] font-semibold text-warning"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
}
