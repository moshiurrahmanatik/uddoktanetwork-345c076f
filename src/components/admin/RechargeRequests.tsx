import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, XCircle, Eye, Clock, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  adminListPendingRecharges, approveRecharge, rejectRecharge,
  getRechargeScreenshotUrl, type RechargeRequest,
} from "@/lib/wallet";
import { supabase } from "@/integrations/supabase/client";

type Row = RechargeRequest & { profile?: { full_name: string | null; phone: string | null; email: string | null } };

export function RechargeRequests() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [preview, setPreview] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; notes: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await adminListPendingRecharges();
      const userIds = Array.from(new Set(list.map((r: any) => r.user_id)));
      let profiles: Record<string, any> = {};
      if (userIds.length) {
        const { data } = await supabase
          .from("profiles").select("user_id, full_name, phone, email")
          .in("user_id", userIds);
        for (const p of (data ?? []) as any[]) profiles[p.user_id] = p;
      }
      setRows(list.map((r: any) => ({ ...r, profile: profiles[r.user_id] })));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = filter === "pending" ? rows.filter((r) => r.status === "pending") : rows;

  const onApprove = async (id: string) => {
    if (!confirm("এই রিচার্জ অনুমোদন করবেন? ব্যালেন্সে যোগ হয়ে যাবে।")) return;
    setBusyId(id);
    try {
      await approveRecharge(id);
      toast.success("রিচার্জ অনুমোদিত — ব্যালেন্সে যোগ হয়েছে");
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const onReject = async () => {
    if (!rejecting) return;
    setBusyId(rejecting.id);
    try {
      await rejectRecharge(rejecting.id, rejecting.notes);
      toast.success("প্রত্যাখ্যাত");
      setRejecting(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const viewScreenshot = async (path: string) => {
    const url = await getRechargeScreenshotUrl(path);
    if (url) setPreview(url);
    else toast.error("স্ক্রিনশট লোড করা যায়নি");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">রিচার্জ অনুমোদন</h2>
        <div className="flex items-center gap-2">
          <select
            value={filter} onChange={(e) => setFilter(e.target.value as any)}
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs"
          >
            <option value="pending">শুধু অপেক্ষমাণ</option>
            <option value="all">সব</option>
          </select>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" /> রিফ্রেশ
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        {loading ? (
          <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">কোনো আবেদন নেই।</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-muted text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-2 py-2">ইউজার</th>
                <th className="px-2 py-2">পরিমাণ</th>
                <th className="px-2 py-2">মাধ্যম</th>
                <th className="px-2 py-2">রেফারেন্স</th>
                <th className="px-2 py-2">তারিখ</th>
                <th className="px-2 py-2">স্ট্যাটাস</th>
                <th className="px-2 py-2 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-muted/40">
                  <td className="px-2 py-2">
                    <div className="font-semibold">{r.profile?.full_name ?? "—"}</div>
                    <div className="text-[10px] text-muted-foreground">{r.profile?.phone ?? r.profile?.email ?? r.user_id}</div>
                  </td>
                  <td className="px-2 py-2 font-bold text-emerald-600 dark:text-emerald-400">৳ {r.amount}</td>
                  <td className="px-2 py-2">{r.method ?? "—"}</td>
                  <td className="px-2 py-2 font-mono text-primary">{r.reference ?? "—"}</td>
                  <td className="px-2 py-2 text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString("bn-BD")}</td>
                  <td className="px-2 py-2">
                    {r.status === "pending" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-700 dark:text-amber-300"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>
                    ) : r.status === "approved" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3 w-3" /> অনুমোদিত</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] text-destructive"><XCircle className="h-3 w-3" /> প্রত্যাখ্যাত</span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex justify-end gap-1.5">
                      {r.screenshot_url && (
                        <button
                          onClick={() => viewScreenshot(r.screenshot_url!)}
                          className="rounded bg-primary/15 p-1.5 text-primary hover:bg-primary/25" title="স্ক্রিনশট"
                        ><Eye className="h-3.5 w-3.5" /></button>
                      )}
                      {r.status === "pending" && (
                        <>
                          <button
                            disabled={busyId === r.id}
                            onClick={() => onApprove(r.id)}
                            className="rounded bg-emerald-500/20 p-1.5 text-emerald-700 hover:bg-emerald-500/30 dark:text-emerald-300" title="অনুমোদন"
                          ><CheckCircle2 className="h-3.5 w-3.5" /></button>
                          <button
                            disabled={busyId === r.id}
                            onClick={() => setRejecting({ id: r.id, notes: "" })}
                            className="rounded bg-destructive/15 p-1.5 text-destructive hover:bg-destructive/25" title="প্রত্যাখ্যান"
                          ><XCircle className="h-3.5 w-3.5" /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {preview && (
        <div
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
        >
          <img src={preview} alt="proof" className="max-h-[90vh] max-w-full rounded-lg border border-border" />
        </div>
      )}

      {rejecting && (
        <div
          onClick={() => setRejecting(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-glow">
            <h3 className="text-base font-bold">প্রত্যাখ্যানের কারণ</h3>
            <textarea
              autoFocus rows={3}
              value={rejecting.notes}
              onChange={(e) => setRejecting({ ...rejecting, notes: e.target.value })}
              className="mt-3 w-full rounded-lg border border-border bg-background p-2 text-sm outline-none focus:border-primary"
              placeholder="যেমন: ট্রানজেকশন আইডি ভুল"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setRejecting(null)} className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted">বাতিল</button>
              <button
                disabled={busyId === rejecting.id}
                onClick={onReject}
                className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90"
              >প্রত্যাখ্যান করুন</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
