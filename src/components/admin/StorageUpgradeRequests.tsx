import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, XCircle, Clock, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { sendPushToUser } from "@/lib/push.functions";

import { formatBnDateTime } from "@/lib/utils";
type Req = {
  id: string;
  user_id: string;
  current_used_bytes: number;
  current_limit_mb: number;
  requested_mb: number;
  approved_mb: number | null;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  admin_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type Profile = { user_id: string; email: string | null; full_name: string | null; phone: string | null };

export function StorageUpgradeRequests() {
  const [list, setList] = useState<Req[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, { mb?: number; notes?: string }>>({});

  const refresh = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("storage_upgrade_requests")
      .select("*")
      .order("created_at", { ascending: false });
    const rows = (data as Req[]) ?? [];
    setList(rows);
    const ids = Array.from(new Set(rows.map((r) => r.user_id)));
    if (ids.length) {
      const { data: p } = await supabase
        .from("profiles")
        .select("user_id,email,full_name,phone")
        .in("user_id", ids);
      const m: Record<string, Profile> = {};
      (p ?? []).forEach((x: any) => (m[x.user_id] = x));
      setProfiles(m);
    }
    setLoading(false);
  };

  useEffect(() => { refresh(); }, []);

  const pushToUser = useServerFn(sendPushToUser);

  const approve = async (r: Req) => {
    setBusy(r.id);
    const o = overrides[r.id] ?? {};
    const { error } = await supabase.rpc("approve_storage_upgrade", {
      _request_id: r.id,
      _approved_mb: o.mb ?? r.requested_mb,
      _notes: o.notes ?? undefined,
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("আপগ্রেড অনুমোদিত");
    pushToUser({ data: { userId: r.user_id, title: "স্টোরেজ আপগ্রেড অনুমোদিত ✅", body: `${o.mb ?? r.requested_mb} MB অতিরিক্ত স্টোরেজ পেয়েছেন।`, url: "/storage", tag: `storage-${r.id}` } }).catch(() => {});
    refresh();
  };

  const reject = async (r: Req) => {
    const notes = overrides[r.id]?.notes;
    if (!notes) return toast.error("প্রত্যাখ্যানের কারণ লিখুন");
    setBusy(r.id);
    const { error } = await supabase.rpc("reject_storage_upgrade", { _request_id: r.id, _notes: notes });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("প্রত্যাখ্যাত");
    pushToUser({ data: { userId: r.user_id, title: "স্টোরেজ আপগ্রেড প্রত্যাখ্যাত ❌", body: `কারণ: ${notes}`, url: "/storage", tag: `storage-${r.id}` } }).catch(() => {});
    refresh();
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;
  if (list.length === 0) return <p className="text-sm text-muted-foreground">কোনো অনুরোধ নেই।</p>;

  return (
    <div className="space-y-3">
      {list.map((r) => {
        const p = profiles[r.user_id];
        const o = overrides[r.id] ?? {};
        return (
          <div key={r.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm">
                <div className="font-semibold flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-primary" />
                  {p?.full_name ?? p?.email ?? r.user_id.slice(0, 8)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {p?.email} {p?.phone && `• ${p.phone}`}
                </div>
              </div>
              <Status status={r.status} />
            </div>
            <div className="text-xs text-muted-foreground">
              বর্তমান সীমা: <strong>{r.current_limit_mb} MB</strong> →
              অনুরোধ: <strong>{r.requested_mb} MB</strong>
              {r.approved_mb && <> • অনুমোদিত: <strong>{r.approved_mb} MB</strong></>}
              <br />পাঠানো: {formatBnDateTime(r.created_at)}
            </div>
            {r.reason && <div className="text-xs">কারণ: {r.reason}</div>}
            {r.admin_notes && <div className="text-xs text-muted-foreground">এডমিন: {r.admin_notes}</div>}

            {r.status === "pending" && (
              <div className="grid gap-2 sm:grid-cols-2 pt-2 border-t border-border">
                <input
                  type="number" min={r.current_limit_mb + 1} max={5000}
                  defaultValue={r.requested_mb}
                  onChange={(e) => setOverrides((s) => ({ ...s, [r.id]: { ...s[r.id], mb: Number(e.target.value) } }))}
                  placeholder="অনুমোদিত MB"
                  className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
                />
                <input
                  type="text"
                  onChange={(e) => setOverrides((s) => ({ ...s, [r.id]: { ...s[r.id], notes: e.target.value } }))}
                  placeholder="নোট (প্রত্যাখ্যানে বাধ্যতামূলক)"
                  className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
                />
                <button
                  disabled={busy === r.id}
                  onClick={() => approve(r)}
                  className="h-9 rounded-lg bg-emerald-500 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  {busy === r.id ? "..." : "অনুমোদন"}
                </button>
                <button
                  disabled={busy === r.id || !o.notes}
                  onClick={() => reject(r)}
                  className="h-9 rounded-lg bg-destructive text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  প্রত্যাখ্যান
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Status({ status }: { status: Req["status"] }) {
  if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-500"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>;
  if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-1 text-[10px] font-semibold text-destructive"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-[10px] font-semibold text-warning"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
}
