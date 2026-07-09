import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, XCircle, Clock, RefreshCw, Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  adminListPendingRecharges, approveRecharge, rejectRecharge, adminUpdateRecharge,
  type RechargeRequest,
} from "@/lib/wallet";
import { supabase } from "@/integrations/supabase/client";
import { sendPushToUser } from "@/lib/push.functions";

import { formatBnDateTime } from "@/lib/utils";
type Row = RechargeRequest & { profile?: { full_name: string | null; phone: string | null; email: string | null } };

type EditState = {
  id: string;
  amount: string;
  method: string;
  reference: string;
  sender_msisdn: string;
  notes: string;
};

export function RechargeRequests() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");

  const [rejecting, setRejecting] = useState<{ id: string; notes: string } | null>(null);
  const [editing, setEditing] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);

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

  const pushToUser = useServerFn(sendPushToUser);

  const onApprove = async (id: string) => {
    if (!confirm("এই রিচার্জ অনুমোদন করবেন? ব্যালেন্সে যোগ হয়ে যাবে।")) return;
    setBusyId(id);
    try {
      await approveRecharge(id);
      toast.success("রিচার্জ অনুমোদিত — ব্যালেন্সে যোগ হয়েছে");
      const row = rows.find((r) => r.id === id);
      if (row) {
        pushToUser({ data: { userId: row.user_id, title: "রিচার্জ অনুমোদিত ✅", body: `আপনার ৳${row.amount} রিচার্জ অনুমোদিত হয়েছে।`, url: "/recharge", tag: `recharge-${id}` } }).catch(() => {});
      }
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
      const row = rows.find((r) => r.id === rejecting!.id);
      if (row) {
        pushToUser({ data: { userId: row.user_id, title: "রিচার্জ প্রত্যাখ্যাত ❌", body: `কারণ: ${rejecting!.notes || "উল্লেখ নেই"}`, url: "/recharge", tag: `recharge-${row.id}` } }).catch(() => {});
      }
      setRejecting(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (r: Row) => {
    setEditing({
      id: r.id,
      amount: String(r.amount ?? ""),
      method: r.method ?? "",
      reference: r.reference ?? "",
      sender_msisdn: (r as any).sender_msisdn ?? "",
      notes: (r as any).notes ?? "",
    });
  };

  const saveEdit = async (thenApprove: boolean) => {
    if (!editing) return;
    const amt = Number(editing.amount);
    if (!Number.isFinite(amt) || amt <= 0) { toast.error("সঠিক পরিমাণ দিন"); return; }
    setSaving(true);
    try {
      await adminUpdateRecharge(editing.id, {
        amount: amt,
        method: editing.method.trim() || null,
        reference: editing.reference.trim() || null,
        sender_msisdn: editing.sender_msisdn.trim() || null,
        notes: editing.notes.trim() || null,
      });
      toast.success("এডিট সংরক্ষিত");
      const id = editing.id;
      setEditing(null);
      await load();
      if (thenApprove) await onApprove(id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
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
                <th className="px-2 py-2">প্রেরকের নাম্বার</th>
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
                  <td className="px-2 py-2 font-mono text-[11px]">{(r as any).sender_msisdn ?? "—"}</td>
                  <td className="px-2 py-2 font-mono text-primary">{r.reference ?? "—"}</td>
                  <td className="px-2 py-2 text-[10px] text-muted-foreground">{formatBnDateTime(r.created_at)}</td>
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
                      {r.status === "pending" && (
                        <>
                          <button
                            disabled={busyId === r.id}
                            onClick={() => openEdit(r)}
                            className="rounded bg-sky-500/15 p-1.5 text-sky-700 hover:bg-sky-500/25 dark:text-sky-300" title="এডিট"
                          ><Pencil className="h-3.5 w-3.5" /></button>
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


      {rejecting && (
        <div
          onClick={() => setRejecting(null)}
          className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-background/70 backdrop-blur-sm"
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

      {editing && (
        <div
          onClick={() => !saving && setEditing(null)}
          className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-background/70 backdrop-blur-sm"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-glow">
            <h3 className="text-base font-bold">রিচার্জ এডিট করুন</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">পরিবর্তনের পর সেভ বা সেভ + অনুমোদন করুন</p>

            <div className="mt-4 grid gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">পরিমাণ (৳)</label>
                <input
                  type="number" inputMode="decimal" min="0" step="1"
                  value={editing.amount}
                  onChange={(e) => setEditing({ ...editing, amount: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">মাধ্যম</label>
                <input
                  value={editing.method}
                  onChange={(e) => setEditing({ ...editing, method: e.target.value })}
                  placeholder="bkash / nagad / rocket / bank"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">প্রেরকের নাম্বার</label>
                <input
                  value={editing.sender_msisdn}
                  onChange={(e) => setEditing({ ...editing, sender_msisdn: e.target.value })}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">রেফারেন্স / TrxID</label>
                <input
                  value={editing.reference}
                  onChange={(e) => setEditing({ ...editing, reference: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">নোট</label>
                <textarea
                  rows={2}
                  value={editing.notes}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                disabled={saving}
                onClick={() => setEditing(null)}
                className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted"
              >বাতিল</button>
              <button
                disabled={saving}
                onClick={() => saveEdit(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                সেভ করুন
              </button>
              <button
                disabled={saving}
                onClick={() => saveEdit(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                সেভ + অনুমোদন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
